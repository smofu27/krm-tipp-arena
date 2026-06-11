import { describe, expect, test } from "vitest";
import { tipPoints, basePoints, jokerPhase, tournamentWeek, type TipScoreInput } from "../lib/scoring";

const TEAM_A = 1; // Heim
const TEAM_B = 2; // Auswärts

const base = (over: Partial<TipScoreInput>): TipScoreInput => ({
  tipHome: 0, tipAway: 0, scoreHome: 0, scoreAway: 0,
  stage: "group", isHeartMatch: false, isJoker: false,
  advanceTeamId: null, winnerTeamId: null, ...over,
});

// ============ PFLICHT-TESTVEKTOREN aus der Spezifikation (§2) ============
describe("Pflicht-Testvektoren", () => {
  test("1) Tipp 2:1, Ergebnis 2:1, Gruppe → 4 (exakt)", () => {
    expect(tipPoints(base({ tipHome: 2, tipAway: 1, scoreHome: 2, scoreAway: 1 }))).toBe(4);
  });

  test("2) Tipp 3:1, Ergebnis 2:0, Gruppe → 3 (Tordifferenz)", () => {
    expect(tipPoints(base({ tipHome: 3, tipAway: 1, scoreHome: 2, scoreAway: 0 }))).toBe(3);
  });

  test("3) Tipp 0:0, Ergebnis 1:1, Gruppe → 3 (richtiges Remis, falsches Ergebnis)", () => {
    expect(tipPoints(base({ tipHome: 0, tipAway: 0, scoreHome: 1, scoreAway: 1 }))).toBe(3);
  });

  test("4) Tipp 1:0, Ergebnis 3:1, Gruppe → 2 (Tendenz)", () => {
    expect(tipPoints(base({ tipHome: 1, tipAway: 0, scoreHome: 3, scoreAway: 1 }))).toBe(2);
  });

  test("5) Tipp 2:1, Ergebnis 1:2, Gruppe → 0", () => {
    expect(tipPoints(base({ tipHome: 2, tipAway: 1, scoreHome: 1, scoreAway: 2 }))).toBe(0);
  });

  test("6) Tipp 2:0, Ergebnis 2:0, Gruppe + AUT beteiligt → 8 (4 × Herz)", () => {
    expect(tipPoints(base({ tipHome: 2, tipAway: 0, scoreHome: 2, scoreAway: 0, isHeartMatch: true }))).toBe(8);
  });

  test("7) Tipp 3:1, Ergebnis 2:0, Gruppe + Joker → 6 (3 × Joker)", () => {
    expect(tipPoints(base({ tipHome: 3, tipAway: 1, scoreHome: 2, scoreAway: 0, isJoker: true }))).toBe(6);
  });

  test("8) Tipp 2:0, Ergebnis 2:0, Gruppe + CRO + Joker → 16 (4 × 2 × 2, max ×4)", () => {
    expect(tipPoints(base({ tipHome: 2, tipAway: 0, scoreHome: 2, scoreAway: 0, isHeartMatch: true, isJoker: true }))).toBe(16);
  });

  test("9) K.o.: Tipp 1:1 + Aufstieg A; 1:1 n. 120, A siegt i. E. → 5 (4 + 1)", () => {
    expect(tipPoints(base({
      tipHome: 1, tipAway: 1, scoreHome: 1, scoreAway: 1, stage: "r16",
      advanceTeamId: TEAM_A, winnerTeamId: TEAM_A,
    }))).toBe(5);
  });

  test("10) K.o.: Tipp 2:1 (Aufstieg auto = Heim); 1:1 n. 120, Heim siegt i. E. → 1 (0 + 1)", () => {
    expect(tipPoints(base({
      tipHome: 2, tipAway: 1, scoreHome: 1, scoreAway: 1, stage: "r32",
      advanceTeamId: TEAM_A, // automatisch gesetzt, weil Sieg Heim getippt
      winnerTeamId: TEAM_A,
    }))).toBe(1);
  });

  test("11) K.o.: Tipp 1:1 + Aufstieg B; 1:1 n. 120, A siegt i. E., BIH beteiligt → 8 ((4+0) × Herz)", () => {
    expect(tipPoints(base({
      tipHome: 1, tipAway: 1, scoreHome: 1, scoreAway: 1, stage: "r32", isHeartMatch: true,
      advanceTeamId: TEAM_B, winnerTeamId: TEAM_A,
    }))).toBe(8);
  });
});

// ============ Zusätzliche Absicherung ============
describe("Randfälle", () => {
  test("Tordifferenz schlägt Tendenz nicht: Tipp 1:0 vs 2:1 → 3 (gleiche Differenz)", () => {
    expect(basePoints(1, 0, 2, 1)).toBe(3);
  });

  test("Falsche Tendenz bei Remis-Ergebnis: Tipp 1:0, Ergebnis 0:0 → 0", () => {
    expect(basePoints(1, 0, 0, 0)).toBe(0);
  });

  test("Remis getippt, Auswärtssieg → 0", () => {
    expect(basePoints(1, 1, 0, 2)).toBe(0);
  });

  test("K.o. mit Sieg-Tipp und korrektem Aufsteiger: 2:1 bei 2:1, Heim steigt auf → 5", () => {
    expect(tipPoints(base({
      tipHome: 2, tipAway: 1, scoreHome: 2, scoreAway: 1, stage: "final",
      advanceTeamId: TEAM_A, winnerTeamId: TEAM_A,
    }))).toBe(5);
  });

  test("K.o. Herz + Joker + exakt + Aufstieg: (4+1) × 4 = 20", () => {
    expect(tipPoints(base({
      tipHome: 1, tipAway: 1, scoreHome: 1, scoreAway: 1, stage: "qf",
      isHeartMatch: true, isJoker: true, advanceTeamId: TEAM_A, winnerTeamId: TEAM_A,
    }))).toBe(20);
  });

  test("Gruppe ignoriert Aufstiegsfelder (kein +1)", () => {
    expect(tipPoints(base({
      tipHome: 2, tipAway: 1, scoreHome: 2, scoreAway: 1, stage: "group",
      advanceTeamId: TEAM_A, winnerTeamId: TEAM_A,
    }))).toBe(4);
  });

  test("Joker-Phasen: group→1, r32/r16→2, qf/sf/third/final→3", () => {
    expect(jokerPhase("group")).toBe(1);
    expect(jokerPhase("r32")).toBe(2);
    expect(jokerPhase("r16")).toBe(2);
    expect(jokerPhase("qf")).toBe(3);
    expect(jokerPhase("sf")).toBe(3);
    expect(jokerPhase("third")).toBe(3);
    expect(jokerPhase("final")).toBe(3);
  });

  test("Turnierwochen (Europe/Vienna, inkl. Nachtspiele über Mitternacht)", () => {
    expect(tournamentWeek(new Date("2026-06-11T19:00:00Z"))).toBe(1); // Eröffnung 21:00 MESZ
    expect(tournamentWeek(new Date("2026-06-14T23:00:00Z"))).toBe(2); // 15.6. 01:00 MESZ → W2
    expect(tournamentWeek(new Date("2026-06-21T19:00:00Z"))).toBe(2); // 21.6. 21:00 MESZ → W2
    expect(tournamentWeek(new Date("2026-06-21T22:00:00Z"))).toBe(3); // 22.6. 00:00 MESZ → W3 (Mitternachtsgrenze!)
    expect(tournamentWeek(new Date("2026-06-28T02:00:00Z"))).toBe(3); // 28.6. 04:00 MESZ → W3
    expect(tournamentWeek(new Date("2026-07-12T01:00:00Z"))).toBe(5); // 12.7. 03:00 MESZ → W5
    expect(tournamentWeek(new Date("2026-07-19T19:00:00Z"))).toBe(6); // Finale
  });
});
