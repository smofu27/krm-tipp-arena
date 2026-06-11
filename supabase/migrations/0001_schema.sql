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
