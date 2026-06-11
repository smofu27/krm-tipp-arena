// football-data.org v4 → KRM Tipp-Arena: Mapping & Sync-Kern.
// Grundsätze: NICHTS raten. Unbekannte Stages/Teams ⇒ Abbruch mit Report.
// Teams/Spiele existieren bereits (setup_all.sql) — wir verifizieren und verknüpfen über external_id.

export interface FdScore {
  winner: "HOME_TEAM" | "AWAY_TEAM" | "DRAW" | null;
  duration: "REGULAR" | "EXTRA_TIME" | "PENALTY_SHOOTOUT";
  fullTime: { home: number | null; away: number | null };
  penalties?: { home: number | null; away: number | null } | null;
}

export interface FdMatch {
  id: number;
  utcDate: string;
  status: string; // SCHEDULED|TIMED|IN_PLAY|PAUSED|FINISHED|SUSPENDED|POSTPONED|CANCELLED|AWARDED
  stage: string;
  group?: string | null; // "GROUP_A" …
  homeTeam: { id: number | null; name: string | null; tla?: string | null };
  awayTeam: { id: number | null; name: string | null; tla?: string | null };
  score: FdScore;
}

// ---------- Stage-Mapping (explizit; Unbekanntes ⇒ Fehler) ----------
const STAGE_MAP: Record<string, "group" | "r32" | "r16" | "qf" | "sf" | "third" | "final"> = {
  GROUP_STAGE: "group",
  // WM 2026 hat erstmals ein Sechzehntelfinale — beide plausiblen API-Bezeichner abgedeckt;
  // der Stage-Zensus im Verify-Modus bestätigt den tatsächlichen Wert VOR dem ersten Sync.
  LAST_32: "r32",
  ROUND_OF_32: "r32",
  LAST_16: "r16",
  ROUND_OF_16: "r16",
  QUARTER_FINALS: "qf",
  QUARTER_FINAL: "qf",
  SEMI_FINALS: "sf",
  SEMI_FINAL: "sf",
  THIRD_PLACE: "third",
  THIRD_PLACE_PLAYOFF: "third",
  PLAY_OFF_FOR_THIRD_PLACE: "third",
  FINAL: "final",
};

export function mapStage(apiStage: string): "group" | "r32" | "r16" | "qf" | "sf" | "third" | "final" {
  const mapped = STAGE_MAP[apiStage];
  if (!mapped) throw new Error(`UNBEKANNTE_STAGE:${apiStage}`);
  return mapped;
}

export function stageCensus(matches: Pick<FdMatch, "stage">[]): Record<string, number> {
  const census: Record<string, number> = {};
  for (const m of matches) census[m.stage] = (census[m.stage] ?? 0) + 1;
  return census;
}

// ---------- Team-Mapping: API-Name (EN) → fifa_code ----------
// Mehrere Schreibweisen je Team; Vergleich case-insensitiv, Akzente normalisiert.
const TEAM_ALIASES: Record<string, string[]> = {
  MEX: ["Mexico"], RSA: ["South Africa"], KOR: ["South Korea", "Korea Republic"],
  CZE: ["Czechia", "Czech Republic"], CAN: ["Canada"],
  BIH: ["Bosnia and Herzegovina", "Bosnia-Herzegovina", "Bosnia & Herzegovina"],
  QAT: ["Qatar"], SUI: ["Switzerland"], BRA: ["Brazil"], MAR: ["Morocco"], HAI: ["Haiti"],
  SCO: ["Scotland"], USA: ["United States", "USA", "United States of America"],
  PAR: ["Paraguay"], AUS: ["Australia"], TUR: ["Turkey", "Türkiye", "Turkiye"],
  GER: ["Germany"], CUW: ["Curaçao", "Curacao"],
  CIV: ["Ivory Coast", "Côte d'Ivoire", "Cote d'Ivoire", "Cote DIvoire"],
  ECU: ["Ecuador"], NED: ["Netherlands", "Holland"], JPN: ["Japan"], SWE: ["Sweden"],
  TUN: ["Tunisia"], BEL: ["Belgium"], EGY: ["Egypt"], IRN: ["Iran", "IR Iran"],
  NZL: ["New Zealand"], ESP: ["Spain"],
  CPV: ["Cape Verde", "Cabo Verde", "Cape Verde Islands"],
  KSA: ["Saudi Arabia"], URU: ["Uruguay"], FRA: ["France"], SEN: ["Senegal"], IRQ: ["Iraq"],
  NOR: ["Norway"], ARG: ["Argentina"], ALG: ["Algeria"], AUT: ["Austria"], JOR: ["Jordan"],
  POR: ["Portugal"],
  COD: ["DR Congo", "Congo DR", "Democratic Republic of the Congo", "Congo, Democratic Republic"],
  UZB: ["Uzbekistan"], COL: ["Colombia"], ENG: ["England"], CRO: ["Croatia"], GHA: ["Ghana"],
  PAN: ["Panama"],
};

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const NAME_TO_CODE: Map<string, string> = new Map();
for (const [code, names] of Object.entries(TEAM_ALIASES))
  for (const n of names) NAME_TO_CODE.set(norm(n), code);

/** API-Teamname → unser fifa_code; null = unbekannt (Aufrufer sammelt & bricht ab). */
export function teamCode(apiName: string | null | undefined): string | null {
  if (!apiName) return null;
  return NAME_TO_CODE.get(norm(apiName)) ?? null;
}

// ---------- Score-Semantik ----------
// Verifiziert am Referenzfall WM-2022-Finale Argentinien–Frankreich:
//   duration = PENALTY_SHOOTOUT, fullTime = 3:3 (Stand nach 120, OHNE Elfmeter),
//   penalties = 4:2, winner = HOME_TEAM (Argentinien).
// ⇒ Wertungsstand = score.fullTime (API zählt Elfmetertore dort nicht mit).
// ⇒ Aufsteiger = score.winner (berücksichtigt Elfmeterschießen).
export interface MappedResult {
  status: "scheduled" | "in_play" | "finished";
  scoreHome: number | null;
  scoreAway: number | null;
  winnerSide: "home" | "away" | null; // nur K.o. relevant
  note?: string;
}

export function mapResult(m: FdMatch): MappedResult {
  let status: MappedResult["status"];
  switch (m.status) {
    case "FINISHED":
    case "AWARDED":
      status = "finished"; break;
    case "IN_PLAY":
    case "PAUSED":
      status = "in_play"; break;
    case "SCHEDULED":
    case "TIMED":
      status = "scheduled"; break;
    default:
      // SUSPENDED/POSTPONED/CANCELLED: nicht werten, melden
      return { status: "scheduled", scoreHome: null, scoreAway: null, winnerSide: null, note: `STATUS:${m.status}` };
  }
  const scoreHome = status === "scheduled" ? null : m.score.fullTime.home;
  const scoreAway = status === "scheduled" ? null : m.score.fullTime.away;
  const winnerSide =
    status === "finished" && m.score.winner === "HOME_TEAM" ? "home"
    : status === "finished" && m.score.winner === "AWAY_TEAM" ? "away"
    : null;
  return { status, scoreHome, scoreAway, winnerSide };
}

/** Referenzfall-Prüfung (WM-2022-Finale). true nur bei exakt erwarteter Semantik. */
export function check2022Final(m: FdMatch): { ok: boolean; detail: string } {
  const home = teamCode(m.homeTeam.name);
  const away = teamCode(m.awayTeam.name);
  const r = mapResult(m);
  const ok =
    home === "ARG" && away === "FRA" &&
    m.score.duration === "PENALTY_SHOOTOUT" &&
    r.scoreHome === 3 && r.scoreAway === 3 &&
    (m.score.penalties?.home ?? null) === 4 && (m.score.penalties?.away ?? null) === 2 &&
    r.winnerSide === "home";
  const detail =
    `teams=${home}–${away} duration=${m.score.duration} wertung=${r.scoreHome}:${r.scoreAway} ` +
    `penalties=${m.score.penalties?.home}:${m.score.penalties?.away} winner=${r.winnerSide}`;
  return { ok, detail };
}

// ---------- Match-Resolution: API-Match → unsere matches.id ----------
export interface OurMatch {
  id: number;
  external_id: string | null;
  stage: string;
  kickoff_utc: string;
  home_team_id: number | null;
  away_team_id: number | null;
}

export function resolveMatch(
  api: FdMatch,
  ours: OurMatch[],
  codeToTeamId: Map<string, number>
): { match: OurMatch | null; reason: string } {
  // 1) bereits verknüpft
  const byExt = ours.find((o) => o.external_id === String(api.id));
  if (byExt) return { match: byExt, reason: "external_id" };

  const stage = mapStage(api.stage);
  const candidates = ours.filter((o) => o.stage === stage);

  // 2) Gruppenspiele (Teams stehen immer fest): über beide Teams
  if (stage === "group") {
    const h = teamCode(api.homeTeam.name);
    const a = teamCode(api.awayTeam.name);
    if (!h || !a) return { match: null, reason: `UNBEKANNTES_TEAM:${api.homeTeam.name}|${api.awayTeam.name}` };
    const hid = codeToTeamId.get(h);
    const aid = codeToTeamId.get(a);
    const hit = candidates.find((o) => o.home_team_id === hid && o.away_team_id === aid);
    return hit
      ? { match: hit, reason: "teams" }
      : { match: null, reason: `KEIN_GRUPPENMATCH:${h}-${a}` };
  }

  // 3) K.o.: stage + exakte Anstoßzeit (im Spielplan 2026 eindeutig — wird im Verify geprüft)
  const t = new Date(api.utcDate).getTime();
  const hits = candidates.filter((o) => new Date(o.kickoff_utc).getTime() === t);
  if (hits.length === 1) return { match: hits[0], reason: "stage+kickoff" };
  return { match: null, reason: `KO_AMBIG:${stage}@${api.utcDate}(${hits.length})` };
}
