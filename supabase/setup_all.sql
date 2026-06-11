-- ************************************************************
-- KRM Tipp-Arena 26 — KOMPLETTES SETUP
-- Im Supabase-Dashboard: SQL Editor → New query → alles einfügen → Run.
-- Idempotent: kann gefahrlos mehrfach ausgeführt werden.
-- Enthält: 0001_schema.sql, 0002_scoring.sql, 0003_rls.sql, 0004_seed_data.sql
-- ************************************************************


-- ============ 0001_schema.sql ============
-- ============================================================
-- KRM Tipp-Arena 26 — 0001 Schema
-- ============================================================

create table if not exists public.teams (
  id            serial primary key,
  fifa_code     text not null unique,
  name_de       text not null,
  name_hr       text not null,
  flag_emoji    text not null,
  group_letter  char(1),
  is_heart_team boolean not null default false
);

create table if not exists public.matches (
  id               integer primary key,           -- offizielle FIFA-Spielnummer 1–104
  external_id      text,
  stage            text not null check (stage in ('group','r32','r16','qf','sf','third','final')),
  phase            smallint generated always as (
                     case when stage = 'group' then 1
                          when stage in ('r32','r16') then 2
                          else 3 end) stored,     -- Joker-Phasen
  group_letter     char(1),
  matchday         smallint,
  kickoff_utc      timestamptz not null,
  home_team_id     integer references public.teams(id),
  away_team_id     integer references public.teams(id),
  home_placeholder text,                          -- z. B. '2A', 'W74', '3:ABCDF', 'L101'
  away_placeholder text,
  venue            text,
  status           text not null default 'scheduled' check (status in ('scheduled','in_play','finished')),
  score_home       smallint check (score_home between 0 and 30),
  score_away       smallint check (score_away between 0 and 30),
  winner_team_id   integer references public.teams(id),  -- K.o.: Aufsteiger inkl. Elferschießen
  is_heart_match   boolean not null default false,
  updated_at       timestamptz not null default now()
);
create index if not exists matches_kickoff_idx on public.matches (kickoff_utc);

create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text not null,
  alias           text unique check (alias is null or char_length(alias) between 3 and 20),
  language        text not null default 'de' check (language in ('de','hr')),
  department      text check (department in ('produktion','buero','sonstige')),
  pot_optin       boolean not null default false,
  pot_paid        boolean not null default false,  -- nur Admin
  email_reminders boolean not null default true,
  is_admin        boolean not null default false,
  is_active       boolean not null default true,
  onboarded_at    timestamptz,
  created_at      timestamptz not null default now()
);

create table if not exists public.tips (
  user_id         uuid not null references public.profiles(id) on delete cascade,
  match_id        integer not null references public.matches(id) on delete cascade,
  tip_home        smallint not null check (tip_home between 0 and 15),
  tip_away        smallint not null check (tip_away between 0 and 15),
  advance_team_id integer references public.teams(id),
  is_joker        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (user_id, match_id)
);

create table if not exists public.bonus_questions (
  id             text primary key,                -- 'champion','topscorer','run_aut','run_cro','run_bih','total_goals'
  qtype          text not null check (qtype in ('team_select','text','stage_select','number')),
  points         smallint not null default 0,
  deadline       timestamptz not null,
  sort           smallint not null default 0,
  correct_team_id  integer references public.teams(id),
  correct_stage    text check (correct_stage in ('group','r32','r16','qf','sf','final','champion')),
  correct_number   integer,
  resolved       boolean not null default false
);

create table if not exists public.bonus_answers (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  question_id  text not null references public.bonus_questions(id) on delete cascade,
  team_id      integer references public.teams(id),
  text_value   text,
  stage_value  text check (stage_value in ('group','r32','r16','qf','sf','final','champion')),
  number_value integer check (number_value is null or number_value between 0 and 1000),
  is_correct   boolean,                           -- für Freitext (Torschützenkönig): Admin wertet
  updated_at   timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table if not exists public.blitz_questions (
  id           bigserial primary key,
  qtype        text not null check (qtype in ('choice','number')),
  question_de  text not null,
  question_hr  text not null,
  options_de   text[],                            -- für choice
  options_hr   text[],
  points       smallint not null default 3,
  opens_at     timestamptz not null default now(),
  deadline     timestamptz not null,
  correct_choice smallint,                        -- Index in options
  correct_number numeric,
  resolved     boolean not null default false,
  created_at   timestamptz not null default now()
);

create table if not exists public.blitz_answers (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  question_id  bigint not null references public.blitz_questions(id) on delete cascade,
  choice_value smallint,
  number_value numeric,
  updated_at   timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table if not exists public.announcements (
  id         bigserial primary key,
  text_de    text not null,
  text_hr    text not null,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id         bigserial primary key,
  actor_id   uuid,
  actor_email text,
  action     text not null,
  entity     text,
  details    jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Trigger: updated_at ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists tips_touch on public.tips;
create trigger tips_touch before update on public.tips
  for each row execute function public.touch_updated_at();
drop trigger if exists matches_touch on public.matches;
create trigger matches_touch before update on public.matches
  for each row execute function public.touch_updated_at();
drop trigger if exists bonus_answers_touch on public.bonus_answers;
create trigger bonus_answers_touch before update on public.bonus_answers
  for each row execute function public.touch_updated_at();

-- ---------- Trigger: is_heart_match automatisch setzen ----------
create or replace function public.set_heart_match() returns trigger
language plpgsql as $$
begin
  new.is_heart_match := exists (
    select 1 from public.teams t
    where t.id in (new.home_team_id, new.away_team_id) and t.is_heart_team
  );
  return new;
end $$;

drop trigger if exists matches_heart on public.matches;
create trigger matches_heart before insert or update of home_team_id, away_team_id on public.matches
  for each row execute function public.set_heart_match();

-- ---------- Trigger: Profil bei Signup anlegen, Admin-Flag setzen ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, is_admin)
  values (new.id, new.email, lower(new.email) = lower('e.kruschitz@krm-recycling.com'))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Trigger: Tipp-Validierung (serverseitig!) ----------
create or replace function public.validate_tip() returns trigger
language plpgsql security definer set search_path = public as $$
declare m public.matches%rowtype;
declare joker_count int;
begin
  select * into m from public.matches where id = new.match_id;
  if m.id is null then raise exception 'match not found'; end if;

  -- Deadline: Änderungen nur bis Anstoß
  if now() >= m.kickoff_utc then
    raise exception 'TIP_LOCKED: kickoff has passed';
  end if;

  if m.stage = 'group' then
    new.advance_team_id := null;
  else
    -- K.o.: bei Nicht-Remis Aufsteiger automatisch = getippter Sieger
    if new.tip_home > new.tip_away then
      new.advance_team_id := m.home_team_id;
    elsif new.tip_home < new.tip_away then
      new.advance_team_id := m.away_team_id;
    else
      -- Remis getippt: Aufsteiger Pflicht (sobald Teams feststehen)
      if m.home_team_id is not null and m.away_team_id is not null then
        if new.advance_team_id is null then
          raise exception 'ADVANCE_REQUIRED: draw tip needs advancing team';
        end if;
        if new.advance_team_id not in (m.home_team_id, m.away_team_id) then
          raise exception 'ADVANCE_INVALID: team not in this match';
        end if;
      end if;
    end if;
  end if;

  -- Joker: max 1 pro Phase
  if new.is_joker then
    select count(*) into joker_count
    from public.tips t join public.matches mm on mm.id = t.match_id
    where t.user_id = new.user_id and t.is_joker
      and mm.phase = m.phase and t.match_id <> new.match_id;
    if joker_count > 0 then
      raise exception 'JOKER_USED: only one joker per phase';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists tips_validate on public.tips;
create trigger tips_validate before insert or update on public.tips
  for each row execute function public.validate_tip();

-- ---------- Trigger: Audit bei Ergebnis-Änderungen ----------
create or replace function public.audit_match_result() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (old.score_home is distinct from new.score_home)
     or (old.score_away is distinct from new.score_away)
     or (old.status is distinct from new.status)
     or (old.winner_team_id is distinct from new.winner_team_id)
     or (old.home_team_id is distinct from new.home_team_id)
     or (old.away_team_id is distinct from new.away_team_id) then
    insert into public.audit_log (actor_id, actor_email, action, entity, details)
    values (
      auth.uid(),
      (select email from public.profiles where id = auth.uid()),
      'match_update',
      'match:' || new.id,
      jsonb_build_object(
        'old', jsonb_build_object('score_home', old.score_home, 'score_away', old.score_away,
                                  'status', old.status, 'winner_team_id', old.winner_team_id,
                                  'home_team_id', old.home_team_id, 'away_team_id', old.away_team_id),
        'new', jsonb_build_object('score_home', new.score_home, 'score_away', new.score_away,
                                  'status', new.status, 'winner_team_id', new.winner_team_id,
                                  'home_team_id', new.home_team_id, 'away_team_id', new.away_team_id)
      )
    );
  end if;
  return new;
end $$;

drop trigger if exists matches_audit on public.matches;
create trigger matches_audit after update on public.matches
  for each row execute function public.audit_match_result();

-- ---------- Schutz: Nicht-Admins dürfen sensible Profilfelder nicht ändern ----------
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare requester_is_admin boolean;
begin
  select coalesce(is_admin, false) into requester_is_admin
  from public.profiles where id = auth.uid();
  if not coalesce(requester_is_admin, false) then
    new.is_admin   := old.is_admin;
    new.pot_paid   := old.pot_paid;
    new.is_active  := old.is_active;
    new.email      := old.email;
    new.id         := old.id;
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();


-- ============ 0002_scoring.sql ============
-- ============================================================
-- KRM Tipp-Arena 26 — 0002 Scoring-Funktion + Views
-- Punkte werden live aus den Views berechnet → jede Ergebnis-
-- änderung wirkt sofort, kein manueller Recalc nötig.
-- ============================================================

-- ---------- Kernfunktion: Punkte für einen Tipp ----------
-- Basis: 4 exakt / 3 Tordifferenz (inkl. falsches Remis) / 2 Tendenz / 0
-- K.o.: +1 wenn Aufsteiger korrekt (Elferschießen zählt)
-- Multiplikatoren: Herzensteam ×2, Joker ×2 (multiplikativ, max ×4)
create or replace function public.fn_tip_points(
  p_tip_home int, p_tip_away int,
  p_score_home int, p_score_away int,
  p_is_ko boolean,
  p_advance_correct boolean,
  p_is_heart boolean,
  p_is_joker boolean
) returns int
language plpgsql immutable as $$
declare base int := 0;
declare adv  int := 0;
declare mult int := 1;
begin
  if p_score_home is null or p_score_away is null then return 0; end if;

  if p_tip_home = p_score_home and p_tip_away = p_score_away then
    base := 4;
  elsif (p_tip_home - p_tip_away) = (p_score_home - p_score_away) then
    base := 3;
  elsif sign(p_tip_home - p_tip_away) = sign(p_score_home - p_score_away) then
    base := 2;
  else
    base := 0;
  end if;

  if p_is_ko and p_advance_correct then adv := 1; end if;
  if p_is_heart then mult := mult * 2; end if;
  if p_is_joker then mult := mult * 2; end if;

  return (base + adv) * mult;
end $$;

-- ---------- Turnierwoche (Europe/Vienna) ----------
create or replace function public.fn_week(p_kickoff timestamptz) returns int
language sql immutable as $$
  select case
    when (p_kickoff at time zone 'Europe/Vienna')::date <= date '2026-06-14' then 1
    when (p_kickoff at time zone 'Europe/Vienna')::date <= date '2026-06-21' then 2
    when (p_kickoff at time zone 'Europe/Vienna')::date <= date '2026-06-28' then 3
    when (p_kickoff at time zone 'Europe/Vienna')::date <= date '2026-07-05' then 4
    when (p_kickoff at time zone 'Europe/Vienna')::date <= date '2026-07-12' then 5
    else 6
  end
$$;

-- ---------- Punkte je Tipp (nur beendete Spiele) ----------
create or replace view public.scores
with (security_invoker = off) as
select
  t.user_id,
  t.match_id,
  m.stage,
  m.phase,
  m.kickoff_utc,
  public.fn_week(m.kickoff_utc) as week,
  m.is_heart_match,
  t.is_joker,
  t.updated_at as tip_updated_at,
  (t.tip_home = m.score_home and t.tip_away = m.score_away) as is_exact,
  public.fn_tip_points(
    t.tip_home, t.tip_away, m.score_home, m.score_away,
    m.stage <> 'group',
    (t.advance_team_id is not null and t.advance_team_id = m.winner_team_id),
    m.is_heart_match, t.is_joker
  ) as points
from public.tips t
join public.matches m on m.id = t.match_id
where m.status = 'finished' and m.score_home is not null and m.score_away is not null;

-- ---------- Bonuspunkte ----------
create or replace view public.bonus_scores
with (security_invoker = off) as
select
  ba.user_id,
  ba.question_id,
  case
    when not bq.resolved then 0
    when bq.qtype = 'team_select'  and ba.team_id = bq.correct_team_id then bq.points
    when bq.qtype = 'stage_select' and ba.stage_value = bq.correct_stage then bq.points
    when bq.qtype = 'text'         and coalesce(ba.is_correct, false) then bq.points
    else 0
  end as points
from public.bonus_answers ba
join public.bonus_questions bq on bq.id = ba.question_id;

-- ---------- Blitztipp-Punkte (Auswahl exakt; Zahl: nächstgelegen, Gleichstand alle) ----------
create or replace view public.blitz_scores
with (security_invoker = off) as
select
  ba.user_id,
  ba.question_id,
  case
    when not bq.resolved then 0
    when bq.qtype = 'choice' and ba.choice_value = bq.correct_choice then bq.points
    when bq.qtype = 'number' and bq.correct_number is not null
      and abs(ba.number_value - bq.correct_number) = (
        select min(abs(b2.number_value - bq.correct_number))
        from public.blitz_answers b2
        where b2.question_id = bq.id and b2.number_value is not null)
      then bq.points
    else 0
  end as points
from public.blitz_answers ba
join public.blitz_questions bq on bq.id = ba.question_id;

-- ---------- Gesamtwertung ----------
-- Tiebreaker: Punkte → exakte Tipps → geringste Abweichung Schätzfrage → Los (Admin)
create or replace view public.leaderboard_overall
with (security_invoker = off) as
with mp as (
  select user_id,
         sum(points)::int as match_points,
         count(*) filter (where is_exact)::int as exact_count,
         count(*)::int as scored_tips
  from public.scores group by user_id
), bp as (
  select user_id, sum(points)::int as bonus_points from public.bonus_scores group by user_id
), zp as (
  select user_id, sum(points)::int as blitz_points from public.blitz_scores group by user_id
), guess as (
  select ba.user_id, ba.number_value as goals_guess,
         case when bq.resolved and bq.correct_number is not null
              then abs(ba.number_value - bq.correct_number) end as goals_deviation
  from public.bonus_answers ba
  join public.bonus_questions bq on bq.id = ba.question_id and bq.id = 'total_goals'
), tc as (
  select user_id, count(*)::int as tips_count from public.tips group by user_id
)
select
  p.id as user_id, p.alias, p.department, p.pot_optin, p.pot_paid,
  coalesce(mp.match_points,0) + coalesce(bp.bonus_points,0) + coalesce(zp.blitz_points,0) as total_points,
  coalesce(mp.match_points,0) as match_points,
  coalesce(bp.bonus_points,0) as bonus_points,
  coalesce(zp.blitz_points,0) as blitz_points,
  coalesce(mp.exact_count,0)  as exact_count,
  coalesce(tc.tips_count,0)   as tips_count,
  guess.goals_guess, guess.goals_deviation,
  rank() over (order by
    coalesce(mp.match_points,0) + coalesce(bp.bonus_points,0) + coalesce(zp.blitz_points,0) desc,
    coalesce(mp.exact_count,0) desc,
    guess.goals_deviation asc nulls last
  )::int as rank
from public.profiles p
left join mp on mp.user_id = p.id
left join bp on bp.user_id = p.id
left join zp on zp.user_id = p.id
left join guess on guess.user_id = p.id
left join tc on tc.user_id = p.id
where p.alias is not null and p.is_active;

-- ---------- Wochenwertung ----------
create or replace view public.leaderboard_week
with (security_invoker = off) as
select s.user_id, p.alias, p.pot_optin, p.pot_paid, s.week,
       sum(s.points)::int as points,
       count(*) filter (where s.is_exact)::int as exact_count,
       rank() over (partition by s.week order by sum(s.points) desc,
                    count(*) filter (where s.is_exact) desc)::int as rank
from public.scores s
join public.profiles p on p.id = s.user_id and p.alias is not null and p.is_active
group by s.user_id, p.alias, p.pot_optin, p.pot_paid, s.week;

-- ---------- Phasenwertung (Vorrunde / K.o.) ----------
create or replace view public.leaderboard_phase
with (security_invoker = off) as
select s.user_id, p.alias,
       case when s.stage = 'group' then 'group' else 'ko' end as phase_class,
       sum(s.points)::int as points,
       count(*) filter (where s.is_exact)::int as exact_count,
       rank() over (partition by (case when s.stage='group' then 'group' else 'ko' end)
                    order by sum(s.points) desc,
                    count(*) filter (where s.is_exact) desc)::int as rank
from public.scores s
join public.profiles p on p.id = s.user_id and p.alias is not null and p.is_active
group by s.user_id, p.alias, (case when s.stage='group' then 'group' else 'ko' end);

-- ---------- Abteilungs-Battle ----------
-- Durchschnitt; nur Mitglieder mit Tipps auf ≥ 50 % der bereits angepfiffenen Spiele
create or replace view public.leaderboard_department
with (security_invoker = off) as
with played as (
  select count(*)::numeric as n from public.matches where kickoff_utc <= now()
), eligible as (
  select p.id, p.department,
         coalesce((select sum(points) from public.scores s where s.user_id = p.id), 0)::int as pts
  from public.profiles p, played
  where p.alias is not null and p.is_active and p.department is not null
    and (select count(*) from public.tips t join public.matches m on m.id = t.match_id
         where t.user_id = p.id and m.kickoff_utc <= now()) >= ceil(played.n / 2.0)
)
select department,
       count(*)::int as member_count,
       round(avg(pts), 1) as avg_points,
       rank() over (order by avg(pts) desc)::int as rank
from eligible group by department;

-- ---------- Goldener Tipp ----------
-- Höchste Punktzahl aus einem Spiel; Gleichstand: spätere Phase, dann frühere Abgabe
create or replace view public.golden_tip
with (security_invoker = off) as
select s.user_id, p.alias, s.match_id, s.points, s.stage, s.phase, s.tip_updated_at,
       rank() over (order by s.points desc, s.phase desc, s.kickoff_utc desc, s.tip_updated_at asc)::int as rank
from public.scores s
join public.profiles p on p.id = s.user_id and p.alias is not null and p.is_active
where s.points > 0;

-- ---------- Tipp-Transparenz: fremde Tipps erst ab Anstoß ----------
create or replace view public.tips_public
with (security_invoker = off) as
select t.match_id, t.tip_home, t.tip_away, t.advance_team_id, t.is_joker,
       p.alias, t.user_id,
       s.points, s.is_exact
from public.tips t
join public.matches m on m.id = t.match_id and m.kickoff_utc <= now()
join public.profiles p on p.id = t.user_id and p.alias is not null and p.is_active
left join public.scores s on s.user_id = t.user_id and s.match_id = t.match_id;

-- ---------- Bonusantworten öffentlich nach Deadline ----------
create or replace view public.bonus_public
with (security_invoker = off) as
select ba.question_id, ba.team_id, ba.text_value, ba.stage_value, ba.number_value,
       p.alias, ba.user_id
from public.bonus_answers ba
join public.bonus_questions bq on bq.id = ba.question_id and bq.deadline <= now()
join public.profiles p on p.id = ba.user_id and p.alias is not null and p.is_active;

-- ---------- Pot-Übersicht (Wochensieger nur Pot-Teilnehmer) ----------
create or replace view public.pot_week_winners
with (security_invoker = off) as
select lw.week, lw.user_id, lw.alias, lw.points, lw.exact_count,
       rank() over (partition by lw.week order by lw.points desc, lw.exact_count desc)::int as pot_rank
from public.leaderboard_week lw
where lw.pot_optin and lw.pot_paid;

-- ---------- Zugriff: Views nur für eingeloggte Nutzer ----------
revoke all on public.scores, public.bonus_scores, public.blitz_scores,
  public.leaderboard_overall, public.leaderboard_week, public.leaderboard_phase,
  public.leaderboard_department, public.golden_tip, public.tips_public,
  public.bonus_public, public.pot_week_winners from anon;
grant select on public.scores, public.bonus_scores, public.blitz_scores,
  public.leaderboard_overall, public.leaderboard_week, public.leaderboard_phase,
  public.leaderboard_department, public.golden_tip, public.tips_public,
  public.bonus_public, public.pot_week_winners to authenticated;


-- ============ 0003_rls.sql ============
-- ============================================================
-- KRM Tipp-Arena 26 — 0003 Row Level Security
-- ============================================================

-- Helper: ist der aktuelle User Admin?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

alter table public.teams           enable row level security;
alter table public.matches         enable row level security;
alter table public.profiles        enable row level security;
alter table public.tips            enable row level security;
alter table public.bonus_questions enable row level security;
alter table public.bonus_answers   enable row level security;
alter table public.blitz_questions enable row level security;
alter table public.blitz_answers   enable row level security;
alter table public.announcements   enable row level security;
alter table public.audit_log       enable row level security;

-- ---------- teams / matches: lesbar für eingeloggte, schreibbar nur Admin ----------
drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams for select to authenticated using (true);
drop policy if exists teams_admin_write on public.teams;
create policy teams_admin_write on public.teams for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists matches_read on public.matches;
create policy matches_read on public.matches for select to authenticated using (true);
drop policy if exists matches_admin_write on public.matches;
create policy matches_admin_write on public.matches for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- profiles: eigenes Profil + Admin; öffentlich ist NUR der Alias (via Views) ----------
drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
-- (INSERT macht der auth-Trigger; DELETE nur via Service-Key/Admin-Prozess)

-- ---------- tips ----------
-- Schreiben: nur Eigentümer, nur vor Anstoß (zusätzlich erzwingt der
-- validate_tip-Trigger die Deadline — doppelter Boden).
drop policy if exists tips_insert_own on public.tips;
create policy tips_insert_own on public.tips for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.matches m
                where m.id = match_id and m.kickoff_utc > now())
  );
drop policy if exists tips_update_own on public.tips;
create policy tips_update_own on public.tips for update to authenticated
  using (
    user_id = auth.uid()
    and exists (select 1 from public.matches m
                where m.id = match_id and m.kickoff_utc > now())
  )
  with check (user_id = auth.uid());
-- Lesen: eigene immer; fremde NICHT direkt (nur über tips_public-View ab Anstoß)
drop policy if exists tips_read_own on public.tips;
create policy tips_read_own on public.tips for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------- bonus_questions: lesbar; nur Admin schreibt ----------
drop policy if exists bq_read on public.bonus_questions;
create policy bq_read on public.bonus_questions for select to authenticated using (true);
drop policy if exists bq_admin_write on public.bonus_questions;
create policy bq_admin_write on public.bonus_questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- bonus_answers: eigene bis Deadline schreibbar ----------
drop policy if exists ba_read_own on public.bonus_answers;
create policy ba_read_own on public.bonus_answers for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists ba_insert_own on public.bonus_answers;
create policy ba_insert_own on public.bonus_answers for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.bonus_questions q
                where q.id = question_id and q.deadline > now())
  );
drop policy if exists ba_update_own on public.bonus_answers;
create policy ba_update_own on public.bonus_answers for update to authenticated
  using (
    (user_id = auth.uid()
     and exists (select 1 from public.bonus_questions q
                 where q.id = question_id and q.deadline > now()))
    or public.is_admin()   -- Admin darf is_correct (Torschützenkönig) werten
  )
  with check (user_id = auth.uid() or public.is_admin());

-- ---------- blitz ----------
drop policy if exists blq_read on public.blitz_questions;
create policy blq_read on public.blitz_questions for select to authenticated
  using (opens_at <= now() or public.is_admin());
drop policy if exists blq_admin_write on public.blitz_questions;
create policy blq_admin_write on public.blitz_questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists bla_read_own on public.blitz_answers;
create policy bla_read_own on public.blitz_answers for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists bla_write_own on public.blitz_answers;
create policy bla_write_own on public.blitz_answers for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.blitz_questions q
                where q.id = question_id and q.opens_at <= now() and q.deadline > now())
  );
drop policy if exists bla_update_own on public.blitz_answers;
create policy bla_update_own on public.blitz_answers for update to authenticated
  using (
    user_id = auth.uid()
    and exists (select 1 from public.blitz_questions q
                where q.id = question_id and q.deadline > now())
  )
  with check (user_id = auth.uid());

-- ---------- announcements ----------
drop policy if exists ann_read on public.announcements;
create policy ann_read on public.announcements for select to authenticated
  using (active or public.is_admin());
drop policy if exists ann_admin_write on public.announcements;
create policy ann_admin_write on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- audit_log: nur Admin liest; Inserts via Trigger/RPC ----------
drop policy if exists audit_admin_read on public.audit_log;
create policy audit_admin_read on public.audit_log for select to authenticated
  using (public.is_admin());

-- RPC für manuelle Admin-Audit-Einträge
create or replace function public.log_admin_action(p_action text, p_entity text, p_details jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  insert into public.audit_log (actor_id, actor_email, action, entity, details)
  values (auth.uid(), (select email from public.profiles where id = auth.uid()),
          p_action, p_entity, p_details);
end $$;

-- Alias-Check fürs Onboarding (umgeht profiles-RLS kontrolliert)
create or replace function public.alias_taken(p_alias text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where lower(alias) = lower(trim(p_alias)) and id <> auth.uid())
$$;


-- ============ 0004_seed_data.sql ============
-- ============================================================
-- KRM Tipp-Arena 26 — 0004 Seed-Daten (GENERIERT aus data/*.json — nicht von Hand editieren)
-- 48 Teams (Final Draw 5.12.2025 + Playoffs März 2026) und alle 104 Spiele.
-- Quelle Spielplan: fixturedownload.com (UTC) + FIFA-Bracket (Wikipedia).
-- ============================================================

insert into public.teams (fifa_code, name_de, name_hr, flag_emoji, group_letter, is_heart_team) values
  ('MEX', 'Mexiko', 'Meksiko', '🇲🇽', 'A', false),
  ('RSA', 'Südafrika', 'Južna Afrika', '🇿🇦', 'A', false),
  ('KOR', 'Südkorea', 'Južna Koreja', '🇰🇷', 'A', false),
  ('CZE', 'Tschechien', 'Češka', '🇨🇿', 'A', false),
  ('CAN', 'Kanada', 'Kanada', '🇨🇦', 'B', false),
  ('BIH', 'Bosnien-Herzegowina', 'Bosna i Hercegovina', '🇧🇦', 'B', true),
  ('QAT', 'Katar', 'Katar', '🇶🇦', 'B', false),
  ('SUI', 'Schweiz', 'Švicarska', '🇨🇭', 'B', false),
  ('BRA', 'Brasilien', 'Brazil', '🇧🇷', 'C', false),
  ('MAR', 'Marokko', 'Maroko', '🇲🇦', 'C', false),
  ('HAI', 'Haiti', 'Haiti', '🇭🇹', 'C', false),
  ('SCO', 'Schottland', 'Škotska', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'C', false),
  ('USA', 'USA', 'SAD', '🇺🇸', 'D', false),
  ('PAR', 'Paraguay', 'Paragvaj', '🇵🇾', 'D', false),
  ('AUS', 'Australien', 'Australija', '🇦🇺', 'D', false),
  ('TUR', 'Türkei', 'Turska', '🇹🇷', 'D', false),
  ('GER', 'Deutschland', 'Njemačka', '🇩🇪', 'E', false),
  ('CUW', 'Curaçao', 'Curaçao', '🇨🇼', 'E', false),
  ('CIV', 'Elfenbeinküste', 'Obala Bjelokosti', '🇨🇮', 'E', false),
  ('ECU', 'Ecuador', 'Ekvador', '🇪🇨', 'E', false),
  ('NED', 'Niederlande', 'Nizozemska', '🇳🇱', 'F', false),
  ('JPN', 'Japan', 'Japan', '🇯🇵', 'F', false),
  ('SWE', 'Schweden', 'Švedska', '🇸🇪', 'F', false),
  ('TUN', 'Tunesien', 'Tunis', '🇹🇳', 'F', false),
  ('BEL', 'Belgien', 'Belgija', '🇧🇪', 'G', false),
  ('EGY', 'Ägypten', 'Egipat', '🇪🇬', 'G', false),
  ('IRN', 'Iran', 'Iran', '🇮🇷', 'G', false),
  ('NZL', 'Neuseeland', 'Novi Zeland', '🇳🇿', 'G', false),
  ('ESP', 'Spanien', 'Španjolska', '🇪🇸', 'H', false),
  ('CPV', 'Kap Verde', 'Zelenortska Republika', '🇨🇻', 'H', false),
  ('KSA', 'Saudi-Arabien', 'Saudijska Arabija', '🇸🇦', 'H', false),
  ('URU', 'Uruguay', 'Urugvaj', '🇺🇾', 'H', false),
  ('FRA', 'Frankreich', 'Francuska', '🇫🇷', 'I', false),
  ('SEN', 'Senegal', 'Senegal', '🇸🇳', 'I', false),
  ('IRQ', 'Irak', 'Irak', '🇮🇶', 'I', false),
  ('NOR', 'Norwegen', 'Norveška', '🇳🇴', 'I', false),
  ('ARG', 'Argentinien', 'Argentina', '🇦🇷', 'J', false),
  ('ALG', 'Algerien', 'Alžir', '🇩🇿', 'J', false),
  ('AUT', 'Österreich', 'Austrija', '🇦🇹', 'J', true),
  ('JOR', 'Jordanien', 'Jordan', '🇯🇴', 'J', false),
  ('POR', 'Portugal', 'Portugal', '🇵🇹', 'K', false),
  ('COD', 'DR Kongo', 'DR Kongo', '🇨🇩', 'K', false),
  ('UZB', 'Usbekistan', 'Uzbekistan', '🇺🇿', 'K', false),
  ('COL', 'Kolumbien', 'Kolumbija', '🇨🇴', 'K', false),
  ('ENG', 'England', 'Engleska', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'L', false),
  ('CRO', 'Kroatien', 'Hrvatska', '🇭🇷', 'L', true),
  ('GHA', 'Ghana', 'Gana', '🇬🇭', 'L', false),
  ('PAN', 'Panama', 'Panama', '🇵🇦', 'L', false)
on conflict (fifa_code) do update set
  name_de = excluded.name_de, name_hr = excluded.name_hr,
  flag_emoji = excluded.flag_emoji, group_letter = excluded.group_letter,
  is_heart_team = excluded.is_heart_team;

insert into public.matches (id, stage, group_letter, matchday, kickoff_utc, home_team_id, away_team_id, home_placeholder, away_placeholder, venue) values
  (1, 'group', 'A', 1, '2026-06-11T19:00:00Z', (select id from public.teams where fifa_code = 'MEX'), (select id from public.teams where fifa_code = 'RSA'), null, null, 'Mexico City'),
  (2, 'group', 'A', 1, '2026-06-12T02:00:00Z', (select id from public.teams where fifa_code = 'KOR'), (select id from public.teams where fifa_code = 'CZE'), null, null, 'Guadalajara'),
  (3, 'group', 'B', 1, '2026-06-12T19:00:00Z', (select id from public.teams where fifa_code = 'CAN'), (select id from public.teams where fifa_code = 'BIH'), null, null, 'Toronto'),
  (4, 'group', 'D', 1, '2026-06-13T01:00:00Z', (select id from public.teams where fifa_code = 'USA'), (select id from public.teams where fifa_code = 'PAR'), null, null, 'Los Angeles'),
  (5, 'group', 'C', 1, '2026-06-14T01:00:00Z', (select id from public.teams where fifa_code = 'HAI'), (select id from public.teams where fifa_code = 'SCO'), null, null, 'Boston'),
  (6, 'group', 'D', 1, '2026-06-14T04:00:00Z', (select id from public.teams where fifa_code = 'AUS'), (select id from public.teams where fifa_code = 'TUR'), null, null, 'Vancouver'),
  (7, 'group', 'C', 1, '2026-06-13T22:00:00Z', (select id from public.teams where fifa_code = 'BRA'), (select id from public.teams where fifa_code = 'MAR'), null, null, 'New York/New Jersey'),
  (8, 'group', 'B', 1, '2026-06-13T19:00:00Z', (select id from public.teams where fifa_code = 'QAT'), (select id from public.teams where fifa_code = 'SUI'), null, null, 'San Francisco Bay Area'),
  (9, 'group', 'E', 1, '2026-06-14T23:00:00Z', (select id from public.teams where fifa_code = 'CIV'), (select id from public.teams where fifa_code = 'ECU'), null, null, 'Philadelphia'),
  (10, 'group', 'E', 1, '2026-06-14T17:00:00Z', (select id from public.teams where fifa_code = 'GER'), (select id from public.teams where fifa_code = 'CUW'), null, null, 'Houston'),
  (11, 'group', 'F', 1, '2026-06-14T20:00:00Z', (select id from public.teams where fifa_code = 'NED'), (select id from public.teams where fifa_code = 'JPN'), null, null, 'Dallas'),
  (12, 'group', 'F', 1, '2026-06-15T02:00:00Z', (select id from public.teams where fifa_code = 'SWE'), (select id from public.teams where fifa_code = 'TUN'), null, null, 'Monterrey'),
  (13, 'group', 'H', 1, '2026-06-15T22:00:00Z', (select id from public.teams where fifa_code = 'KSA'), (select id from public.teams where fifa_code = 'URU'), null, null, 'Miami'),
  (14, 'group', 'H', 1, '2026-06-15T16:00:00Z', (select id from public.teams where fifa_code = 'ESP'), (select id from public.teams where fifa_code = 'CPV'), null, null, 'Atlanta'),
  (15, 'group', 'G', 1, '2026-06-16T01:00:00Z', (select id from public.teams where fifa_code = 'IRN'), (select id from public.teams where fifa_code = 'NZL'), null, null, 'Los Angeles'),
  (16, 'group', 'G', 1, '2026-06-15T19:00:00Z', (select id from public.teams where fifa_code = 'BEL'), (select id from public.teams where fifa_code = 'EGY'), null, null, 'Seattle'),
  (17, 'group', 'I', 1, '2026-06-16T19:00:00Z', (select id from public.teams where fifa_code = 'FRA'), (select id from public.teams where fifa_code = 'SEN'), null, null, 'New York/New Jersey'),
  (18, 'group', 'I', 1, '2026-06-16T22:00:00Z', (select id from public.teams where fifa_code = 'IRQ'), (select id from public.teams where fifa_code = 'NOR'), null, null, 'Boston'),
  (19, 'group', 'J', 1, '2026-06-17T01:00:00Z', (select id from public.teams where fifa_code = 'ARG'), (select id from public.teams where fifa_code = 'ALG'), null, null, 'Kansas City'),
  (20, 'group', 'J', 1, '2026-06-17T04:00:00Z', (select id from public.teams where fifa_code = 'AUT'), (select id from public.teams where fifa_code = 'JOR'), null, null, 'San Francisco Bay Area'),
  (21, 'group', 'L', 1, '2026-06-17T23:00:00Z', (select id from public.teams where fifa_code = 'GHA'), (select id from public.teams where fifa_code = 'PAN'), null, null, 'Toronto'),
  (22, 'group', 'L', 1, '2026-06-17T20:00:00Z', (select id from public.teams where fifa_code = 'ENG'), (select id from public.teams where fifa_code = 'CRO'), null, null, 'Dallas'),
  (23, 'group', 'K', 1, '2026-06-17T17:00:00Z', (select id from public.teams where fifa_code = 'POR'), (select id from public.teams where fifa_code = 'COD'), null, null, 'Houston'),
  (24, 'group', 'K', 1, '2026-06-18T02:00:00Z', (select id from public.teams where fifa_code = 'UZB'), (select id from public.teams where fifa_code = 'COL'), null, null, 'Mexico City'),
  (25, 'group', 'A', 2, '2026-06-18T16:00:00Z', (select id from public.teams where fifa_code = 'CZE'), (select id from public.teams where fifa_code = 'RSA'), null, null, 'Atlanta'),
  (26, 'group', 'B', 2, '2026-06-18T19:00:00Z', (select id from public.teams where fifa_code = 'SUI'), (select id from public.teams where fifa_code = 'BIH'), null, null, 'Los Angeles'),
  (27, 'group', 'B', 2, '2026-06-18T22:00:00Z', (select id from public.teams where fifa_code = 'CAN'), (select id from public.teams where fifa_code = 'QAT'), null, null, 'Vancouver'),
  (28, 'group', 'A', 2, '2026-06-19T01:00:00Z', (select id from public.teams where fifa_code = 'MEX'), (select id from public.teams where fifa_code = 'KOR'), null, null, 'Guadalajara'),
  (29, 'group', 'C', 2, '2026-06-20T01:00:00Z', (select id from public.teams where fifa_code = 'BRA'), (select id from public.teams where fifa_code = 'HAI'), null, null, 'Philadelphia'),
  (30, 'group', 'C', 2, '2026-06-19T22:00:00Z', (select id from public.teams where fifa_code = 'SCO'), (select id from public.teams where fifa_code = 'MAR'), null, null, 'Boston'),
  (31, 'group', 'D', 2, '2026-06-20T04:00:00Z', (select id from public.teams where fifa_code = 'TUR'), (select id from public.teams where fifa_code = 'PAR'), null, null, 'San Francisco Bay Area'),
  (32, 'group', 'D', 2, '2026-06-19T19:00:00Z', (select id from public.teams where fifa_code = 'USA'), (select id from public.teams where fifa_code = 'AUS'), null, null, 'Seattle'),
  (33, 'group', 'E', 2, '2026-06-20T20:00:00Z', (select id from public.teams where fifa_code = 'GER'), (select id from public.teams where fifa_code = 'CIV'), null, null, 'Toronto'),
  (34, 'group', 'E', 2, '2026-06-21T00:00:00Z', (select id from public.teams where fifa_code = 'ECU'), (select id from public.teams where fifa_code = 'CUW'), null, null, 'Kansas City'),
  (35, 'group', 'F', 2, '2026-06-20T17:00:00Z', (select id from public.teams where fifa_code = 'NED'), (select id from public.teams where fifa_code = 'SWE'), null, null, 'Houston'),
  (36, 'group', 'F', 2, '2026-06-21T04:00:00Z', (select id from public.teams where fifa_code = 'TUN'), (select id from public.teams where fifa_code = 'JPN'), null, null, 'Monterrey'),
  (37, 'group', 'H', 2, '2026-06-21T22:00:00Z', (select id from public.teams where fifa_code = 'URU'), (select id from public.teams where fifa_code = 'CPV'), null, null, 'Miami'),
  (38, 'group', 'H', 2, '2026-06-21T16:00:00Z', (select id from public.teams where fifa_code = 'ESP'), (select id from public.teams where fifa_code = 'KSA'), null, null, 'Atlanta'),
  (39, 'group', 'G', 2, '2026-06-21T19:00:00Z', (select id from public.teams where fifa_code = 'BEL'), (select id from public.teams where fifa_code = 'IRN'), null, null, 'Los Angeles'),
  (40, 'group', 'G', 2, '2026-06-22T01:00:00Z', (select id from public.teams where fifa_code = 'NZL'), (select id from public.teams where fifa_code = 'EGY'), null, null, 'Vancouver'),
  (41, 'group', 'I', 2, '2026-06-23T00:00:00Z', (select id from public.teams where fifa_code = 'NOR'), (select id from public.teams where fifa_code = 'SEN'), null, null, 'New York/New Jersey'),
  (42, 'group', 'I', 2, '2026-06-22T21:00:00Z', (select id from public.teams where fifa_code = 'FRA'), (select id from public.teams where fifa_code = 'IRQ'), null, null, 'Philadelphia'),
  (43, 'group', 'J', 2, '2026-06-22T17:00:00Z', (select id from public.teams where fifa_code = 'ARG'), (select id from public.teams where fifa_code = 'AUT'), null, null, 'Dallas'),
  (44, 'group', 'J', 2, '2026-06-23T03:00:00Z', (select id from public.teams where fifa_code = 'JOR'), (select id from public.teams where fifa_code = 'ALG'), null, null, 'San Francisco Bay Area'),
  (45, 'group', 'L', 2, '2026-06-23T20:00:00Z', (select id from public.teams where fifa_code = 'ENG'), (select id from public.teams where fifa_code = 'GHA'), null, null, 'Boston'),
  (46, 'group', 'L', 2, '2026-06-23T23:00:00Z', (select id from public.teams where fifa_code = 'PAN'), (select id from public.teams where fifa_code = 'CRO'), null, null, 'Toronto'),
  (47, 'group', 'K', 2, '2026-06-23T17:00:00Z', (select id from public.teams where fifa_code = 'POR'), (select id from public.teams where fifa_code = 'UZB'), null, null, 'Houston'),
  (48, 'group', 'K', 2, '2026-06-24T02:00:00Z', (select id from public.teams where fifa_code = 'COL'), (select id from public.teams where fifa_code = 'COD'), null, null, 'Guadalajara'),
  (49, 'group', 'C', 3, '2026-06-24T22:00:00Z', (select id from public.teams where fifa_code = 'SCO'), (select id from public.teams where fifa_code = 'BRA'), null, null, 'Miami'),
  (50, 'group', 'C', 3, '2026-06-24T22:00:00Z', (select id from public.teams where fifa_code = 'MAR'), (select id from public.teams where fifa_code = 'HAI'), null, null, 'Atlanta'),
  (51, 'group', 'B', 3, '2026-06-24T19:00:00Z', (select id from public.teams where fifa_code = 'SUI'), (select id from public.teams where fifa_code = 'CAN'), null, null, 'Vancouver'),
  (52, 'group', 'B', 3, '2026-06-24T19:00:00Z', (select id from public.teams where fifa_code = 'BIH'), (select id from public.teams where fifa_code = 'QAT'), null, null, 'Seattle'),
  (53, 'group', 'A', 3, '2026-06-25T01:00:00Z', (select id from public.teams where fifa_code = 'CZE'), (select id from public.teams where fifa_code = 'MEX'), null, null, 'Mexico City'),
  (54, 'group', 'A', 3, '2026-06-25T01:00:00Z', (select id from public.teams where fifa_code = 'RSA'), (select id from public.teams where fifa_code = 'KOR'), null, null, 'Monterrey'),
  (55, 'group', 'E', 3, '2026-06-25T20:00:00Z', (select id from public.teams where fifa_code = 'CUW'), (select id from public.teams where fifa_code = 'CIV'), null, null, 'Philadelphia'),
  (56, 'group', 'E', 3, '2026-06-25T20:00:00Z', (select id from public.teams where fifa_code = 'ECU'), (select id from public.teams where fifa_code = 'GER'), null, null, 'New York/New Jersey'),
  (57, 'group', 'F', 3, '2026-06-25T23:00:00Z', (select id from public.teams where fifa_code = 'JPN'), (select id from public.teams where fifa_code = 'SWE'), null, null, 'Dallas'),
  (58, 'group', 'F', 3, '2026-06-25T23:00:00Z', (select id from public.teams where fifa_code = 'TUN'), (select id from public.teams where fifa_code = 'NED'), null, null, 'Kansas City'),
  (59, 'group', 'D', 3, '2026-06-26T02:00:00Z', (select id from public.teams where fifa_code = 'TUR'), (select id from public.teams where fifa_code = 'USA'), null, null, 'Los Angeles'),
  (60, 'group', 'D', 3, '2026-06-26T02:00:00Z', (select id from public.teams where fifa_code = 'PAR'), (select id from public.teams where fifa_code = 'AUS'), null, null, 'San Francisco Bay Area'),
  (61, 'group', 'I', 3, '2026-06-26T19:00:00Z', (select id from public.teams where fifa_code = 'NOR'), (select id from public.teams where fifa_code = 'FRA'), null, null, 'Boston'),
  (62, 'group', 'I', 3, '2026-06-26T19:00:00Z', (select id from public.teams where fifa_code = 'SEN'), (select id from public.teams where fifa_code = 'IRQ'), null, null, 'Toronto'),
  (63, 'group', 'G', 3, '2026-06-27T03:00:00Z', (select id from public.teams where fifa_code = 'EGY'), (select id from public.teams where fifa_code = 'IRN'), null, null, 'Seattle'),
  (64, 'group', 'G', 3, '2026-06-27T03:00:00Z', (select id from public.teams where fifa_code = 'NZL'), (select id from public.teams where fifa_code = 'BEL'), null, null, 'Vancouver'),
  (65, 'group', 'H', 3, '2026-06-27T00:00:00Z', (select id from public.teams where fifa_code = 'CPV'), (select id from public.teams where fifa_code = 'KSA'), null, null, 'Houston'),
  (66, 'group', 'H', 3, '2026-06-27T00:00:00Z', (select id from public.teams where fifa_code = 'URU'), (select id from public.teams where fifa_code = 'ESP'), null, null, 'Guadalajara'),
  (67, 'group', 'L', 3, '2026-06-27T21:00:00Z', (select id from public.teams where fifa_code = 'PAN'), (select id from public.teams where fifa_code = 'ENG'), null, null, 'New York/New Jersey'),
  (68, 'group', 'L', 3, '2026-06-27T21:00:00Z', (select id from public.teams where fifa_code = 'CRO'), (select id from public.teams where fifa_code = 'GHA'), null, null, 'Philadelphia'),
  (69, 'group', 'J', 3, '2026-06-28T02:00:00Z', (select id from public.teams where fifa_code = 'ALG'), (select id from public.teams where fifa_code = 'AUT'), null, null, 'Kansas City'),
  (70, 'group', 'J', 3, '2026-06-28T02:00:00Z', (select id from public.teams where fifa_code = 'JOR'), (select id from public.teams where fifa_code = 'ARG'), null, null, 'Dallas'),
  (71, 'group', 'K', 3, '2026-06-27T23:30:00Z', (select id from public.teams where fifa_code = 'COL'), (select id from public.teams where fifa_code = 'POR'), null, null, 'Miami'),
  (72, 'group', 'K', 3, '2026-06-27T23:30:00Z', (select id from public.teams where fifa_code = 'COD'), (select id from public.teams where fifa_code = 'UZB'), null, null, 'Atlanta'),
  (73, 'r32', null, null, '2026-06-28T19:00:00Z', null, null, '2A', '2B', 'Los Angeles'),
  (74, 'r32', null, null, '2026-06-29T20:30:00Z', null, null, '1E', '3:ABCDF', 'Boston'),
  (75, 'r32', null, null, '2026-06-30T01:00:00Z', null, null, '1F', '2C', 'Monterrey'),
  (76, 'r32', null, null, '2026-06-29T17:00:00Z', null, null, '1C', '2F', 'Houston'),
  (77, 'r32', null, null, '2026-06-30T21:00:00Z', null, null, '1I', '3:CDFGH', 'New York/New Jersey'),
  (78, 'r32', null, null, '2026-06-30T17:00:00Z', null, null, '2E', '2I', 'Dallas'),
  (79, 'r32', null, null, '2026-07-01T01:00:00Z', null, null, '1A', '3:CEFHI', 'Mexico City'),
  (80, 'r32', null, null, '2026-07-01T16:00:00Z', null, null, '1L', '3:EHIJK', 'Atlanta'),
  (81, 'r32', null, null, '2026-07-02T00:00:00Z', null, null, '1D', '3:BEFIJ', 'San Francisco Bay Area'),
  (82, 'r32', null, null, '2026-07-01T20:00:00Z', null, null, '1G', '3:AEHIJ', 'Seattle'),
  (83, 'r32', null, null, '2026-07-02T23:00:00Z', null, null, '2K', '2L', 'Toronto'),
  (84, 'r32', null, null, '2026-07-02T19:00:00Z', null, null, '1H', '2J', 'Los Angeles'),
  (85, 'r32', null, null, '2026-07-03T03:00:00Z', null, null, '1B', '3:EFGIJ', 'Vancouver'),
  (86, 'r32', null, null, '2026-07-03T22:00:00Z', null, null, '1J', '2H', 'Miami'),
  (87, 'r32', null, null, '2026-07-04T01:30:00Z', null, null, '1K', '3:DEIJL', 'Kansas City'),
  (88, 'r32', null, null, '2026-07-03T18:00:00Z', null, null, '2D', '2G', 'Dallas'),
  (89, 'r16', null, null, '2026-07-04T21:00:00Z', null, null, 'W74', 'W77', 'Philadelphia'),
  (90, 'r16', null, null, '2026-07-04T17:00:00Z', null, null, 'W73', 'W75', 'Houston'),
  (91, 'r16', null, null, '2026-07-05T20:00:00Z', null, null, 'W76', 'W78', 'New York/New Jersey'),
  (92, 'r16', null, null, '2026-07-06T00:00:00Z', null, null, 'W79', 'W80', 'Mexico City'),
  (93, 'r16', null, null, '2026-07-06T19:00:00Z', null, null, 'W83', 'W84', 'Dallas'),
  (94, 'r16', null, null, '2026-07-07T00:00:00Z', null, null, 'W81', 'W82', 'Seattle'),
  (95, 'r16', null, null, '2026-07-07T16:00:00Z', null, null, 'W86', 'W88', 'Atlanta'),
  (96, 'r16', null, null, '2026-07-07T20:00:00Z', null, null, 'W85', 'W87', 'Vancouver'),
  (97, 'qf', null, null, '2026-07-09T20:00:00Z', null, null, 'W89', 'W90', 'Boston'),
  (98, 'qf', null, null, '2026-07-10T19:00:00Z', null, null, 'W93', 'W94', 'Los Angeles'),
  (99, 'qf', null, null, '2026-07-11T21:00:00Z', null, null, 'W91', 'W92', 'Miami'),
  (100, 'qf', null, null, '2026-07-12T01:00:00Z', null, null, 'W95', 'W96', 'Kansas City'),
  (101, 'sf', null, null, '2026-07-14T19:00:00Z', null, null, 'W97', 'W98', 'Dallas'),
  (102, 'sf', null, null, '2026-07-15T19:00:00Z', null, null, 'W99', 'W100', 'Atlanta'),
  (103, 'third', null, null, '2026-07-18T21:00:00Z', null, null, 'L101', 'L102', 'Miami'),
  (104, 'final', null, null, '2026-07-19T19:00:00Z', null, null, 'W101', 'W102', 'New York/New Jersey')
on conflict (id) do update set
  stage = excluded.stage, group_letter = excluded.group_letter, matchday = excluded.matchday,
  kickoff_utc = excluded.kickoff_utc, venue = excluded.venue,
  home_placeholder = excluded.home_placeholder, away_placeholder = excluded.away_placeholder;

-- ---------- Bonusfragen (Deadline: Fr 12.06.2026 20:00 MESZ = 18:00 UTC) ----------
insert into public.bonus_questions (id, qtype, points, deadline, sort) values
  ('champion',    'team_select',  10, '2026-06-12T18:00:00Z', 1),
  ('topscorer',   'text',          5, '2026-06-12T18:00:00Z', 2),
  ('run_aut',     'stage_select',  5, '2026-06-12T18:00:00Z', 3),
  ('run_cro',     'stage_select',  5, '2026-06-12T18:00:00Z', 4),
  ('run_bih',     'stage_select',  5, '2026-06-12T18:00:00Z', 5),
  ('total_goals', 'number',        0, '2026-06-12T18:00:00Z', 6)
on conflict (id) do update set deadline = excluded.deadline, points = excluded.points, sort = excluded.sort;

-- ---------- Start-Banner ----------
insert into public.announcements (text_de, text_hr, active)
select '⚽ Willkommen in der KRM Tipp-Arena 26! Bonusfragen bis Fr 12.6., 20:00 Uhr ausfüllen.',
       '⚽ Dobrodošli u KRM Tipp-Arenu 26! Bonus pitanja ispunite do petka 12.6. u 20:00.',
       true
where not exists (select 1 from public.announcements);

