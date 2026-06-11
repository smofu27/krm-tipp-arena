// npm run sync:matches [verify|sync]
// Dünner CLI-Wrapper: ruft die abgesicherte Route der LIVE-App auf (DRY — eine Sync-Logik).
// Braucht .env.local: NEXT_PUBLIC_SITE_URL + CRON_SECRET.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = {};
for (const line of readFileSync(join(root, ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"#]*?)"?\s*$/);
  if (m) env[m[1]] = m[2].trim();
}

const mode = process.argv[2] === "sync" ? "sync" : "verify";
const base = env.NEXT_PUBLIC_SITE_URL ?? "https://krm-tipp-arena.vercel.app";
if (!env.CRON_SECRET) { console.error("✗ CRON_SECRET fehlt in .env.local"); process.exit(1); }

console.log(`→ POST ${base}/api/cron/sync-results?mode=${mode}`);
const res = await fetch(`${base}/api/cron/sync-results?mode=${mode}`, {
  method: "POST",
  headers: { "x-cron-key": env.CRON_SECRET },
});
const body = await res.json();
console.log(`HTTP ${res.status}`);
console.log(JSON.stringify(body, null, 2));
process.exit(body.ok ? 0 : 1);
