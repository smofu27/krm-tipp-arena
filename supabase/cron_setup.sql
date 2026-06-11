-- ============================================================
-- KRM Tipp-Arena 26 — Scheduler via Supabase (pg_cron + pg_net)
-- Im SQL-Editor ausführen. VORHER unten 'DEIN_CRON_SECRET' ersetzen!
-- pg_cron läuft in UTC: Fenster 17:00–07:00 MESZ = 15:00–05:00 UTC.
-- Idempotent: bestehende Jobs werden ersetzt.
-- ============================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Alte Jobs entfernen (falls vorhanden)
do $$
declare j record;
begin
  for j in select jobid from cron.job
           where jobname in ('krm_sync_abend','krm_sync_nacht','krm_sync_0500','krm_daily_reminder')
  loop
    perform cron.unschedule(j.jobid);
  end loop;
end $$;

-- Ergebnis-Sync alle 10 Minuten, 15:00–23:59 UTC (= 17:00–01:59 MESZ)
select cron.schedule(
  'krm_sync_abend',
  '*/10 15-23 * * *',
  $$ select net.http_post(
       url     := 'https://krm-tipp-arena.vercel.app/api/cron/sync-results',
       headers := '{"x-cron-key": "DEIN_CRON_SECRET", "Content-Type": "application/json"}'::jsonb,
       body    := '{}'::jsonb,
       timeout_milliseconds := 30000
     ) $$
);

-- Ergebnis-Sync alle 10 Minuten, 00:00–04:59 UTC (= 02:00–06:59 MESZ)
select cron.schedule(
  'krm_sync_nacht',
  '*/10 0-4 * * *',
  $$ select net.http_post(
       url     := 'https://krm-tipp-arena.vercel.app/api/cron/sync-results',
       headers := '{"x-cron-key": "DEIN_CRON_SECRET", "Content-Type": "application/json"}'::jsonb,
       body    := '{}'::jsonb,
       timeout_milliseconds := 30000
     ) $$
);

-- Abschluss-Lauf 05:00 UTC (= 07:00 MESZ, Fensterende)
select cron.schedule(
  'krm_sync_0500',
  '0 5 * * *',
  $$ select net.http_post(
       url     := 'https://krm-tipp-arena.vercel.app/api/cron/sync-results',
       headers := '{"x-cron-key": "DEIN_CRON_SECRET", "Content-Type": "application/json"}'::jsonb,
       body    := '{}'::jsonb,
       timeout_milliseconds := 30000
     ) $$
);

-- Täglicher Reminder 05:00 UTC = 07:00 MESZ.
-- HINWEIS: Der Vercel-Cron auf /api/cron/reminders existiert bereits und macht dasselbe.
-- Diesen Job nur aktivieren, wenn du den Versand stattdessen über Supabase laufen lassen
-- willst (sonst auskommentiert lassen, um Doppel-Mails zu vermeiden):
-- select cron.schedule(
--   'krm_daily_reminder',
--   '0 5 * * *',
--   $$ select net.http_post(
--        url     := 'https://krm-tipp-arena.vercel.app/api/cron/daily-reminder',
--        headers := '{"x-cron-key": "DEIN_CRON_SECRET", "Content-Type": "application/json"}'::jsonb,
--        body    := '{}'::jsonb,
--        timeout_milliseconds := 30000
--      ) $$
-- );

-- ---------- Nachweis: eingerichtete Jobs anzeigen ----------
select jobid, jobname, schedule, active from cron.job where jobname like 'krm_%' order by jobname;

-- ---------- Kontrolle nach ein paar Minuten: letzte Läufe ----------
-- select jobname, status, return_message, start_time
-- from cron.job_run_details d join cron.job j using (jobid)
-- where jobname like 'krm_%' order by start_time desc limit 10;
