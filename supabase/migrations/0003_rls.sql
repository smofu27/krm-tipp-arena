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
