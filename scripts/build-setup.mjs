// Baut supabase/setup_all.sql — ein einziges Script für den Supabase-SQL-Editor
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "supabase/migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

let out = `-- ************************************************************
-- KRM Tipp-Arena 26 — KOMPLETTES SETUP
-- Im Supabase-Dashboard: SQL Editor → New query → alles einfügen → Run.
-- Idempotent: kann gefahrlos mehrfach ausgeführt werden.
-- Enthält: ${files.join(", ")}
-- ************************************************************

`;
for (const f of files) {
  out += `\n-- ============ ${f} ============\n` + readFileSync(join(dir, f), "utf8") + "\n";
}
writeFileSync(join(root, "supabase/setup_all.sql"), out);
console.log("OK: supabase/setup_all.sql gebaut aus:", files.join(", "));
