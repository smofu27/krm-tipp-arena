import type { Lang } from "./i18n";
import type { Match, Team } from "./types";

const TZ = "Europe/Vienna";

export function teamName(team: Team | null | undefined, lang: Lang): string {
  if (!team) return "—";
  return lang === "hr" ? team.name_hr : team.name_de;
}

/** Platzhalter-Token → lesbarer Text. Tokens: '1A','2B','3:ABCDF','W74','L101' */
export function placeholderText(token: string | null, lang: Lang, t: (k: string, v?: Record<string, string | number>) => string): string {
  if (!token) return "—";
  if (token.startsWith("3:")) return t("ph.3", { x: token.slice(2).split("").join("/") });
  const m = token.match(/^([12WL])(.+)$/);
  if (!m) return token;
  return t(`ph.${m[1]}`, { x: m[2] });
}

export function viennaDateKey(utcIso: string): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date(utcIso)); // YYYY-MM-DD
}

export function viennaTime(utcIso: string): string {
  return new Intl.DateTimeFormat("de-AT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })
    .format(new Date(utcIso));
}

export function viennaDayLabel(dateKey: string, lang: Lang, t: (k: string) => string): string {
  const todayKey = viennaDateKey(new Date().toISOString());
  const tomorrowKey = viennaDateKey(new Date(Date.now() + 86400000).toISOString());
  const d = new Date(dateKey + "T12:00:00");
  const formatted = new Intl.DateTimeFormat(lang === "hr" ? "hr-HR" : "de-AT", {
    timeZone: TZ, weekday: "long", day: "numeric", month: "long",
  }).format(d);
  if (dateKey === todayKey) return `${t("tips.today")} · ${formatted}`;
  if (dateKey === tomorrowKey) return `${t("tips.tomorrow")} · ${formatted}`;
  return formatted;
}

export function countdown(kickoffUtc: string, now: Date = new Date()): { h: number; m: number; totalMs: number } {
  const ms = new Date(kickoffUtc).getTime() - now.getTime();
  return { h: Math.floor(ms / 3600000), m: Math.floor((ms % 3600000) / 60000), totalMs: ms };
}

export function hasKickedOff(match: Pick<Match, "kickoff_utc">, now: Date = new Date()): boolean {
  return now.getTime() >= new Date(match.kickoff_utc).getTime();
}

/** Punktefarbe nach Spec: grün=4er-Basis exakt, gelb=Differenz, blau=Tendenz, grau=0 */
export function pointsColor(basePts: number): string {
  if (basePts >= 4) return "bg-green-100 text-green-800 border-green-300";
  if (basePts === 3) return "bg-yellow-100 text-yellow-800 border-yellow-300";
  if (basePts === 2) return "bg-blue-100 text-blue-800 border-blue-300";
  return "bg-gray-100 text-gray-600 border-gray-300";
}
