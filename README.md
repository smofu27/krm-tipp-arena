# ⚽ KRM Tipp-Arena 26

Mobile-first WM-2026-Tippspiel der KRM Kunststoff-Recycling-Maschinen GmbH.
Zweisprachig 🇦🇹 DE / 🇭🇷 HR · Magic-Link-Login · 104 Spiele · Herzensteams AUT/CRO/BIH.

**Stack:** Next.js 14 (App Router) + TypeScript + Tailwind · Supabase (Postgres, Auth, RLS) · Vercel · Brevo-SMTP.

| Doku | Inhalt |
|---|---|
| [DEPLOYMENT.md](DEPLOYMENT.md) | Schritt-für-Schritt live gehen (Supabase + Vercel Web-UI, inkl. 🚨 Custom-SMTP) |
| [ADMIN-CHECKLIST.md](ADMIN-CHECKLIST.md) | Erste 10 Minuten + Tagesroutine für den Admin |
| [DECISIONS.md](DECISIONS.md) | Getroffene Annahmen & Architektur-Entscheidungen |
| [TIER2-TODO.md](TIER2-TODO.md) | Offene Tier-2-Punkte (bis So 14.6.) |

## Quickstart lokal
```bash
npm install
cp .env.example .env.local   # Supabase/SMTP-Werte eintragen
npm test                     # Scoring-Engine: 19 Tests (11 Pflichtvektoren) — grün
npm run dev
```

## Datenbank
Komplettes Setup für den Supabase-SQL-Editor: **`supabase/setup_all.sql`** (idempotent).
Einzelmigrationen unter `supabase/migrations/`. Spielplan/Teams: `data/*.json`
→ `npm run gen:seed && npm run gen:setup`.

## Scoring (Kurzfassung)
4 exakt · 3 Tordifferenz · 2 Tendenz · K.o. +1 Aufsteiger (Elferschießen zählt) ·
⭐ Herzensteam ×2 · 🃏 Joker ×2 (max ×4). Punkte werden live in SQL-Views berechnet
(`supabase/migrations/0002_scoring.sql`), `lib/scoring.ts` ist der getestete Spiegel.
