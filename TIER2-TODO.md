# TIER2-TODO.md — offene Punkte (Ziel: bis So 14.6.)

Schon in Tier 1 mitgeliefert (war günstig): Tipp-Transparenz-Liste ✓ · CSV-Export ✓ ·
Wochen-/Phasen-/Abteilungs-/Pot-Tabellen (Views + UI-Umschalter) ✓ · PWA-Manifest + Icons ✓ ·
Reminder-Route + Vercel-Cron ✓ (aktiv, sobald SMTP-Env gesetzt).

## Verbleibend für Tier 2

1. **Joker-UI** (Prio 1, vor So 14.6. unkritisch — Gruppen-Joker bis 28.6. setzbar):
   Button „🃏 Joker setzen“ auf der MatchCard (vor Anstoß), Umsetzen erlaubt; DB-Trigger
   (1/Phase) und Scoring sind fertig. Anzeige im Profil existiert.
2. **Goldener-Tipp-Anzeige:** View `golden_tip` existiert — kleine Karte im Tabellen-Tab
   (Rang 1 + eigener bester Tipp).
3. **▲▼-Bewegung seit Vortag:** Tabelle `leaderboard_snapshots` (user_id, rank, total, date),
   täglicher Cron 04:00 + Delta-Spalte in der Gesamttabelle.
4. **Blitztipps-UI:** Schema + RLS + Scoring-View fertig. Fehlt: Admin-Formular (Anlegen mit
   Öffnungszeit/Deadline) + Karte im Tipp-Tab zwischen den Spielen + Auflösen.
5. **Streak-Badges 🥉🥈🥇 + Rote Laterne:** Berechnung aus `scores` (3/5/8 richtige Tendenzen
   in Folge), Anzeige im Profil + dezent in der Tabelle; Rote Laterne für den letzten Platz.
6. **Wochen-Recap-Mail:** Route `/api/cron/weekly-recap`, Cron So 20:00 UTC (`0 20 * * 0`),
   Inhalt: Wochensieger, Top 5, größte Sprünge, Teaser; zweisprachig nach User-Sprache.
7. **PWA-Install-Hinweis:** kleines dismissbares Banner (beforeinstallprompt / iOS-Hinweis
   „Teilen → Zum Home-Bildschirm“), localStorage-Flag.
8. **Pot-Übersichtskarte:** Summe = 5 € × Zahler, Aufteilung auf 6 Wochen (Rest → Finalwoche),
   Anzeige im Pot-Tab (Daten vorhanden: profiles.pot_paid, pot_week_winners).
9. **Späteinstieg-Sperre 28.6.:** Onboarding ab 29.6. mit Hinweis „Anmeldung geschlossen“
   (ein Datum-Check im Onboarding-Flow).
10. **Optional — Fixture-Sync:** `scripts/sync-fixtures.ts` gegen football-data.org
    (FOOTBALL_DATA_KEY), gleicht Anstoßzeiten/Ergebnisse ab; Admin bleibt Master.
11. **HR-Review:** Kroatische Texte von Muttersprachler:in gegenlesen lassen.
