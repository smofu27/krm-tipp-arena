// Scoring-Engine — Spiegel der SQL-Funktion fn_tip_points (supabase/migrations/0002_scoring.sql).
// Beide Implementierungen MÜSSEN identisch bleiben; die Testvektoren in tests/scoring.test.ts sichern das ab.

export type Stage = "group" | "r32" | "r16" | "qf" | "sf" | "third" | "final";

export interface TipScoreInput {
  tipHome: number;
  tipAway: number;
  scoreHome: number; // Wertungsstand: Gruppe 90 Min / K.o. 120 Min (ohne Elferschießen)
  scoreAway: number;
  stage: Stage;
  isHeartMatch: boolean; // AUT/CRO/BIH beteiligt → ×2 für alle
  isJoker: boolean; // Joker gesetzt → ×2
  /** K.o.: getipptes Aufstiegsteam (bei Sieg-Tipp automatisch der getippte Sieger) */
  advanceTeamId?: number | null;
  /** K.o.: tatsächlicher Aufsteiger inkl. Elferschießen */
  winnerTeamId?: number | null;
}

const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0);

/** Grundpunkte: 4 exakt / 3 Tordifferenz (inkl. Remis-Fall) / 2 Tendenz / 0 */
export function basePoints(tipHome: number, tipAway: number, scoreHome: number, scoreAway: number): number {
  if (tipHome === scoreHome && tipAway === scoreAway) return 4;
  if (tipHome - tipAway === scoreHome - scoreAway) return 3;
  if (sign(tipHome - tipAway) === sign(scoreHome - scoreAway)) return 2;
  return 0;
}

/** Gesamtpunkte eines Tipps: (Grundpunkte + Aufstiegspunkt) × Herz(×2) × Joker(×2), max ×4 */
export function tipPoints(i: TipScoreInput): number {
  const base = basePoints(i.tipHome, i.tipAway, i.scoreHome, i.scoreAway);
  const isKo = i.stage !== "group";
  const advance =
    isKo && i.advanceTeamId != null && i.winnerTeamId != null && i.advanceTeamId === i.winnerTeamId ? 1 : 0;
  let mult = 1;
  if (i.isHeartMatch) mult *= 2;
  if (i.isJoker) mult *= 2;
  return (base + advance) * mult;
}

export function isExact(tipHome: number, tipAway: number, scoreHome: number, scoreAway: number): boolean {
  return tipHome === scoreHome && tipAway === scoreAway;
}

/** Joker-Phase eines Spiels: 1 = Gruppe · 2 = Sechzehntel+Achtel · 3 = Viertel bis Finale */
export function jokerPhase(stage: Stage): 1 | 2 | 3 {
  if (stage === "group") return 1;
  if (stage === "r32" || stage === "r16") return 2;
  return 3;
}

/** Turnierwoche (Europe/Vienna): W1 11.–14.6. · W2 15.–21.6. · W3 22.–28.6. · W4 29.6.–5.7. · W5 6.–12.7. · W6 13.–19.7. */
export function tournamentWeek(kickoffUtc: Date): 1 | 2 | 3 | 4 | 5 | 6 {
  const vienna = new Date(kickoffUtc.toLocaleString("en-US", { timeZone: "Europe/Vienna" }));
  const d = vienna.getFullYear() * 10000 + (vienna.getMonth() + 1) * 100 + vienna.getDate();
  if (d <= 20260614) return 1;
  if (d <= 20260621) return 2;
  if (d <= 20260628) return 3;
  if (d <= 20260705) return 4;
  if (d <= 20260712) return 5;
  return 6;
}
