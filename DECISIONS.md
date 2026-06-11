# DECISIONS.md — getroffene Annahmen & Entscheidungen

## Daten
1. **Spielplan-Quelle:** Alle 104 Spiele mit UTC-Anstoßzeiten aus fixturedownload.com (Stand 10.6.2026), Gruppen aus dem offiziellen Final Draw (5.12.2025), K.o.-Bracket nach FIFA-Reglement (M73–M104, inkl. Drittplatzierten-Slots). Eröffnung: Mexiko–Südafrika, 11.6. 19:00 UTC = **21:00 MESZ** ✓. Daten liegen in `data/teams.json` + `data/matches.json`; `npm run gen:seed` erzeugt daraus die Seed-Migration.
2. **AUT/CRO/BIH alle qualifiziert** (J3, L2, B2) → 9 Herzensteam-Gruppenspiele (Nr. 3, 20, 22, 26, 43, 46, 52, 68, 69).
3. **K.o.-Paarungen:** Platzhalter-Tokens (`1A`, `2B`, `3:ABCDF`, `W74`, `L101`) werden zweisprachig gerendert. Teams weist der Admin unter „K.o.-Paarungen“ zu, sobald sie feststehen — erst dann sind diese Spiele tippbar. (Alternative: Sync-Script `FOOTBALL_DATA_KEY`, Tier 2.)
4. **Venue-Namen:** FIFA-Kurznamen („Dallas“, „Mexico City“ …), kein eigenes Stadion-Mapping.

## Scoring & Regeln
5. **Eine Quelle der Wahrheit:** Punkte werden ausschließlich in SQL berechnet (`fn_tip_points` + Live-Views). Die TS-Engine (`lib/scoring.ts`) ist ein exakter Spiegel für UI-Anzeige und Unit-Tests (19 Tests, inkl. der 11 Pflichtvektoren). „Neu berechnen“ im Admin ist deshalb ein No-Op mit Bestätigung — Ergebnisse wirken sofort.
6. **Tendenz bei Remis-Ergebnis:** Ein Remis-Tipp mit falscher Differenz ist unmöglich (Remis-Tipps haben immer Differenz 0) — der 3-Punkte-Fall deckt „richtiges Remis, falsches Ergebnis“ ab, wie spezifiziert.
7. **Aufstiegs-Logik serverseitig:** Bei Sieg-Tipps setzt der DB-Trigger den Aufsteiger automatisch auf das getippte Siegerteam (auch bei Tipp-Änderung). Bei Remis-Tipps erzwingt der Trigger eine explizite Wahl (Fehler `ADVANCE_REQUIRED`).
8. **Joker:** Schema, Trigger (max. 1/Phase, Phasen 1–3) und Scoring sind fertig; nur die Setz-UI im Tipp-Tab ist Tier 2 (lt. Spez bis So 14.6. — vor Phase 2 reicht das, alle Gruppenspiele sind Phase 1 und der Gruppen-Joker kann bis zum letzten Gruppenspiel gesetzt werden).
9. **Wochengrenzen** nach Spez (W1 11.–14.6. … W6 13.–19.7.), berechnet über Europe/Vienna-Datum des Anstoßes; Nachtspiele (z. B. 01:00/03:00/04:00 MESZ) zählen zum Wien-Kalendertag — getestet.
10. **Goldener Tipp Gleichstand:** „spätere Turnierphase“ = höhere Phase, dann späterer Anstoß, dann früherer Abgabe-Zeitstempel.

## Sicherheit
11. **Doppelter Boden für die Deadline:** RLS-Policy (kickoff > now()) UND Validierungs-Trigger. Fremde Tipps nur über die View `tips_public` (gibt erst ab Anstoß Zeilen zurück); die Basistabelle bleibt für Fremde gesperrt. E-Mail/pot_paid sieht nur der Admin (profiles-RLS), öffentlich ist allein der Alias über definer-Views (für `anon` revoked).
12. **Profil-Härtung:** Trigger `guard_profile_update` verhindert, dass Nicht-Admins `is_admin`, `pot_paid`, `is_active`, `email` ändern — selbst bei direktem API-Zugriff.
13. **Admin-Bootstrap:** `handle_new_user`-Trigger setzt `is_admin` automatisch für e.kruschitz@krm-recycling.com beim ersten Login (kein manueller Seed-Schritt nötig).

## Technik
14. **Next 14.2 / React 18** (stabil, breite Gerätekompatibilität — wichtig für ältere Android-Browser) statt Next 15/React 19.
15. **Magic-Link-Flow:** PKCE mit `/auth/callback`; Supabase-Template (DE+HR kombiniert) liegt in DEPLOYMENT.md, da die Sprache beim Erstlogin unbekannt ist.
16. **Mails:** nodemailer + Brevo-SMTP; ohne SMTP-Env werden Mails sauber geloggt und übersprungen (App bricht nie). Reminder-Cron: `vercel.json` `0 5 * * *` UTC = 07:00 MESZ, geschützt via `CRON_SECRET` (Vercel sendet ihn automatisch als Bearer).
17. **CSV-Export & Tipp-Transparenz-Liste** (Tier 2 lt. Spez) waren billig und sind schon in Tier 1 enthalten.
18. **▲▼-Bewegung seit Vortag** braucht tägliche Snapshots → Tier 2 (Snapshot-Tabelle + Cron), in TIER2-TODO.md.
19. **FAST_BUILD=1-Flag** in next.config.mjs: optionaler CI-Modus ohne Minify für schwache Build-Umgebungen. Vercel baut normal (verifiziert: voller `next build` grün).
20. **Kroatische Texte** von mir übersetzt — bitte von einem/einer Muttersprachler:in im Team gegenlesen lassen (15 Min).
