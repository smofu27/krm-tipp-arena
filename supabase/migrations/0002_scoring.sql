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
