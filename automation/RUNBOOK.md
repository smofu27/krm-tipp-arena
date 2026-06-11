# RUNBOOK — Ergebnis-Automation (football-data.org)

## Architektur in einem Satz
Ein abgesicherter Endpoint (`POST /api/cron/sync-results`, Header `x-cron-key`) zieht alle
WM-Spiele von football-data.org, verknüpft sie einmalig über `external_id` mit unserer DB
(Gruppe: über Teams · K.o.: über Stage+Anstoßzeit), aktualisiert Status/Wertungsstand
(90/120 ohne Elfer) + Aufsteiger und befüllt K.o.-Paarungen automatisch — Punkte rechnen
die Live-Views sofort, jede Korrektur nach „finished" landet im Audit-Log.
**Wichtig:** Teams + 104 Spiele sind bereits per `setup_all.sql` in der DB — der Sync
importiert nichts neu, er verifiziert (Anker-Checks) und verknüpft nur.

## Einmalige Inbetriebnahme (≈ 10 Min)

1. **Vercel-Env ergänzen:** Settings → Environment Variables → `FOOTBALL_DATA_KEY` = dein
   API-Token (free tier reicht; ~10 Calls/Min, wir machen 1–2 pro Lauf). `CRON_SECRET` ist
   schon gesetzt. → **Redeploy** (neues ZIP vorher zu GitHub).
2. **Verify-Lauf (schreibt NICHTS):**
   ```bash
   curl -s -X POST -H "x-cron-key: DEIN_CRON_SECRET" \
     "https://krm-tipp-arena.vercel.app/api/cron/sync-results?mode=verify" | python3 -m json.tool
   ```
   Erwartete Anker im Report:
   - `db_anchors`: total 104 · group 72 · groups 12 · heart_group_matches 9 · heart_flag_ok true ·
     opening 2026-06-11T19:00Z (= 21:00 MESZ, Mexiko–Südafrika) · final 2026-07-19 · teams 48
   - `ref_2022.ok: true` (ARG–FRA: Wertung 3:3, Elfer 4:2, winner home/ARG)
   - `stage_census` enthält den API-Namen des Sechzehntelfinales (16 Spiele) und
     `unknown_stages: []`, `unknown_teams: []`
   **Irgendein Anker rot → STOPP, Report an Claude/Erich — nicht raten.**
   *(Bequemer als curl: `npm run sync:matches` lokal — nutzt .env.local.)*
3. **Erster echter Sync:** gleicher Aufruf ohne `?mode=verify` (oder `npm run sync:matches sync`).
   Report zeigt `linked: 104` (external_ids gesetzt), `updated`, `problems: []`.

## Scheduler (Priorität 1 → 3, erste funktionierende nehmen)

**① Supabase Cron (empfohlen):** `supabase/cron_setup.sql` öffnen, 3× `DEIN_CRON_SECRET`
ersetzen, komplett im SQL-Editor laufen lassen. Die letzte SELECT-Ausgabe (3 Jobs
`krm_sync_*`, active=t) ist der Einrichtungsnachweis — Screenshot/Copy an Erich.
Kontrolle nach 15 Min: auskommentierte `job_run_details`-Query ausführen → status `succeeded`.

**② n8n:** `automation/n8n-workflows.json` → n8n → Workflows → **Import from File** →
im HTTP-Node `DEIN_CRON_SECRET` ersetzen → **Activate**. (Timezone des Workflows: UTC.)

**③ cron-job.org (Gratis-Fallback):** Konto anlegen → **Create cronjob** →
URL `https://krm-tipp-arena.vercel.app/api/cron/sync-results` · Schedule „Every 10 minutes" ·
**Advanced**: Request method POST, Header `x-cron-key` = dein Secret → Save.
Optional zweiter Job für 05:00 UTC auf `/api/cron/daily-reminder` (nur falls der
Vercel-Reminder abgeschaltet wird — sonst Doppel-Mails!).

## Manueller Fallback (immer verfügbar, API-unabhängig)
Admin-Panel: **Ergebnisse** (eintragen/korrigieren/Wertung zurücknehmen) ·
**K.o.-Paarungen** von Hand setzen · „Neu berechnen" (Live-Views — informativ).
Der Sync überschreibt Handeinträge nur mit API-Daten, wenn die API andere Werte liefert;
bei Abweichungen entscheidet, wer zuletzt schreibt — im Zweifel Cron pausieren
(`select cron.unschedule(jobid) …` bzw. n8n deaktivieren) und manuell arbeiten.
Ist `FOOTBALL_DATA_KEY` auf `MANUELL` gesetzt, antwortet die Route mit Hinweis statt Sync.

## Troubleshooting
- `401 unauthorized` → x-cron-key ≠ CRON_SECRET (Tippfehler/Anführungszeichen).
- `FD_HTTP_429` → Rate-Limit der API; nächster 10-Min-Lauf gleicht aus.
- `UNBEKANNTE_STAGE_ODER_TEAMS` → API benennt etwas anders als erwartet; Report enthält
  die Namen → Mapping in `lib/fd-sync.ts` ergänzen (1 Zeile), deployen.
- `KO_AMBIG` → zwei K.o.-Spiele zur selben Zeit (sollte 2026 nicht vorkommen, Verify prüft das).
