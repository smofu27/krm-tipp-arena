// Erzeugt supabase/migrations/0004_seed_data.sql aus data/teams.json + data/matches.json
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const teams = JSON.parse(readFileSync(join(root, "data/teams.json"), "utf8"));
const matches = JSON.parse(readFileSync(join(root, "data/matches.json"), "utf8"));

const q = (s) => (s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`);

let sql = `-- ============================================================
-- KRM Tipp-Arena 26 — 0004 Seed-Daten (GENERIERT aus data/*.json — nicht von Hand editieren)
-- 48 Teams (Final Draw 5.12.2025 + Playoffs März 2026) und alle 104 Spiele.
-- Quelle Spielplan: fixturedownload.com (UTC) + FIFA-Bracket (Wikipedia).
-- ============================================================

`;

sql += "insert into public.teams (fifa_code, name_de, name_hr, flag_emoji, group_letter, is_heart_team) values\n";
sql += teams
  .map((t) => `  (${q(t.code)}, ${q(t.de)}, ${q(t.hr)}, ${q(t.flag)}, ${q(t.group)}, ${t.heart ? "true" : "false"})`)
  .join(",\n");
sql += `
on conflict (fifa_code) do update set
  name_de = excluded.name_de, name_hr = excluded.name_hr,
  flag_emoji = excluded.flag_emoji, group_letter = excluded.group_letter,
  is_heart_team = excluded.is_heart_team;

`;

sql += "insert into public.matches (id, stage, group_letter, matchday, kickoff_utc, home_team_id, away_team_id, home_placeholder, away_placeholder, venue) values\n";
sql += matches
  .map((m) => {
    const home = m.home ? `(select id from public.teams where fifa_code = ${q(m.home)})` : "null";
    const away = m.away ? `(select id from public.teams where fifa_code = ${q(m.away)})` : "null";
    return `  (${m.no}, ${q(m.stage)}, ${q(m.group ?? null)}, ${m.md ?? "null"}, ${q(m.utc)}, ${home}, ${away}, ${q(m.homePh ?? null)}, ${q(m.awayPh ?? null)}, ${q(m.venue)})`;
  })
  .join(",\n");
sql += `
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
`;

writeFileSync(join(root, "supabase/migrations/0004_seed_data.sql"), sql);
console.log(`OK: 0004_seed_data.sql geschrieben (${teams.length} Teams, ${matches.length} Spiele)`);

// Sanity-Checks
const groups = new Set(teams.map((t) => t.group));
const heartCodes = teams.filter((t) => t.heart).map((t) => t.code);
const counts = { group: 0, r32: 0, r16: 0, qf: 0, sf: 0, third: 0, final: 0 };
for (const m of matches) counts[m.stage]++;
const ids = new Set(matches.map((m) => m.no));
console.log("Gruppen:", groups.size, "| Herzensteams:", heartCodes.join(","));
console.log("Spiele je Phase:", JSON.stringify(counts), "| eindeutige IDs:", ids.size);
if (groups.size !== 12 || ids.size !== 104 || counts.group !== 72 || counts.r32 !== 16 ||
    counts.r16 !== 8 || counts.qf !== 4 || counts.sf !== 2 || counts.third !== 1 || counts.final !== 1) {
  console.error("FEHLER: Seed-Daten inkonsistent!");
  process.exit(1);
}
const heartMatches = matches.filter((m) => heartCodes.includes(m.home) || heartCodes.includes(m.away));
console.log("Herzensteam-Gruppenspiele:", heartMatches.map((m) => m.no).join(", "));
