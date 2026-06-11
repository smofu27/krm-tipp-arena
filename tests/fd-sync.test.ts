import { describe, expect, test } from "vitest";
import {
  check2022Final, mapResult, mapStage, resolveMatch, stageCensus, teamCode,
  type FdMatch, type OurMatch,
} from "../lib/fd-sync";
import { tipPoints } from "../lib/scoring";
import { translate } from "../lib/i18n";

const fd = (over: Partial<FdMatch>): FdMatch => ({
  id: 1, utcDate: "2026-06-12T19:00:00Z", status: "FINISHED", stage: "GROUP_STAGE", group: "GROUP_B",
  homeTeam: { id: 10, name: "Canada" }, awayTeam: { id: 11, name: "Bosnia and Herzegovina" },
  score: { winner: "AWAY_TEAM", duration: "REGULAR", fullTime: { home: 1, away: 2 }, penalties: null },
  ...over,
});

// ---------- §1 Referenzfall: WM-2022-Finale (Gate für die Score-Semantik) ----------
describe("Score-Semantik — Referenz WM-2022-Finale", () => {
  const final2022 = fd({
    id: 391881, utcDate: "2022-12-18T15:00:00Z", stage: "FINAL", group: null,
    homeTeam: { id: 762, name: "Argentina" }, awayTeam: { id: 773, name: "France" },
    score: { winner: "HOME_TEAM", duration: "PENALTY_SHOOTOUT", fullTime: { home: 3, away: 3 }, penalties: { home: 4, away: 2 } },
  });

  test("ARG–FRA: Wertungsstand 3:3 (ohne Elfer), Elfer 4:2, winner = Argentinien", () => {
    const check = check2022Final(final2022);
    expect(check.ok, check.detail).toBe(true);
    const r = mapResult(final2022);
    expect([r.scoreHome, r.scoreAway, r.winnerSide]).toEqual([3, 3, "home"]);
  });

  test("Gate schlägt an, wenn die Semantik NICHT passt (fullTime enthielte Elfertore)", () => {
    const wrong = { ...final2022, score: { ...final2022.score, fullTime: { home: 7, away: 5 } } };
    expect(check2022Final(wrong).ok).toBe(false);
  });
});

// ---------- Stage-Mapping: explizit, Unbekanntes bricht ab ----------
describe("Stage-Mapping (inkl. neuem Sechzehntelfinale)", () => {
  test("bekannte Stages", () => {
    expect(mapStage("GROUP_STAGE")).toBe("group");
    expect(mapStage("LAST_32")).toBe("r32");
    expect(mapStage("ROUND_OF_32")).toBe("r32");
    expect(mapStage("LAST_16")).toBe("r16");
    expect(mapStage("QUARTER_FINALS")).toBe("qf");
    expect(mapStage("SEMI_FINALS")).toBe("sf");
    expect(mapStage("THIRD_PLACE")).toBe("third");
    expect(mapStage("FINAL")).toBe("final");
  });
  test("unbekannte Stage wirft (kein Raten)", () => {
    expect(() => mapStage("SWEET_SIXTEEN")).toThrow(/UNBEKANNTE_STAGE/);
  });
  test("Zensus zählt pro Stage", () => {
    expect(stageCensus([fd({}), fd({ stage: "LAST_32" }), fd({ stage: "LAST_32" })]))
      .toEqual({ GROUP_STAGE: 1, LAST_32: 2 });
  });
});

// ---------- Team-Mapping: alle Schreibweisen ----------
describe("Team-Mapping EN → fifa_code", () => {
  test("Aliasse & Akzent-Normalisierung", () => {
    expect(teamCode("Korea Republic")).toBe("KOR");
    expect(teamCode("South Korea")).toBe("KOR");
    expect(teamCode("Côte d'Ivoire")).toBe("CIV");
    expect(teamCode("Ivory Coast")).toBe("CIV");
    expect(teamCode("Türkiye")).toBe("TUR");
    expect(teamCode("Cabo Verde")).toBe("CPV");
    expect(teamCode("Czechia")).toBe("CZE");
    expect(teamCode("United States")).toBe("USA");
    expect(teamCode("Bosnia and Herzegovina")).toBe("BIH");
  });
  test("Unbekanntes Team → null (Aufrufer bricht ab)", () => {
    expect(teamCode("Atlantis")).toBeNull();
  });
});

// ---------- Match-Resolution ----------
describe("Match-Resolution API → DB", () => {
  const codeToId = new Map([["CAN", 5], ["BIH", 6], ["AUT", 39], ["JOR", 40]]);
  const ours: OurMatch[] = [
    { id: 3, external_id: null, stage: "group", kickoff_utc: "2026-06-12T19:00:00Z", home_team_id: 5, away_team_id: 6 },
    { id: 73, external_id: null, stage: "r32", kickoff_utc: "2026-06-28T19:00:00Z", home_team_id: null, away_team_id: null },
    { id: 999, external_id: "424242", stage: "final", kickoff_utc: "2026-07-19T19:00:00Z", home_team_id: null, away_team_id: null },
  ];

  test("Gruppe: über beide Teams", () => {
    const r = resolveMatch(fd({}), ours, codeToId);
    expect(r.match?.id).toBe(3);
  });
  test("K.o. ohne Teams: über stage+kickoff", () => {
    const r = resolveMatch(fd({ stage: "LAST_32", utcDate: "2026-06-28T19:00:00Z", homeTeam: { id: null, name: null }, awayTeam: { id: null, name: null }, status: "TIMED", score: { winner: null, duration: "REGULAR", fullTime: { home: null, away: null } } }), ours, codeToId);
    expect(r.match?.id).toBe(73);
  });
  test("bereits verknüpft: über external_id", () => {
    const r = resolveMatch(fd({ id: 424242, stage: "FINAL" }), ours, codeToId);
    expect(r.match?.id).toBe(999);
    expect(r.reason).toBe("external_id");
  });
  test("kein Treffer → null mit Grund", () => {
    const r = resolveMatch(fd({ homeTeam: { id: 1, name: "Austria" }, awayTeam: { id: 2, name: "Jordan" } }), ours, codeToId);
    expect(r.match).toBeNull();
    expect(r.reason).toContain("KEIN_GRUPPENMATCH");
  });
});

// ---------- §4 E2E (gemockt): Sync-Ergebnis → Punkte mit Herz-Verdopplung ----------
describe("E2E gemockt: API-Ergebnis → Tipp-Punkte", () => {
  // CAN–BIH endet 1:2 (BIH! ⭐ Herzensteam-Spiel → alles ×2)
  const result = mapResult(fd({}));

  test("Demo-User 1: exakt 1:2 getippt → 4 × 2 = 8 Punkte", () => {
    expect(tipPoints({
      tipHome: 1, tipAway: 2, scoreHome: result.scoreHome!, scoreAway: result.scoreAway!,
      stage: "group", isHeartMatch: true, isJoker: false,
    })).toBe(8);
  });
  test("Demo-User 2a: Tordifferenz 0:1 (diff −1 wie 1:2) → 3 × 2 = 6 Punkte", () => {
    expect(tipPoints({
      tipHome: 0, tipAway: 1, scoreHome: result.scoreHome!, scoreAway: result.scoreAway!,
      stage: "group", isHeartMatch: true, isJoker: false,
    })).toBe(6);
  });
  test("Demo-User 2b: reine Tendenz 0:3 → 2 × 2 = 4 Punkte", () => {
    expect(tipPoints({
      tipHome: 0, tipAway: 3, scoreHome: result.scoreHome!, scoreAway: result.scoreAway!,
      stage: "group", isHeartMatch: true, isJoker: false,
    })).toBe(4);
  });
  test("Demo-User 3: daneben 2:0 → 0 Punkte (auch ×2 bleibt 0)", () => {
    expect(tipPoints({
      tipHome: 2, tipAway: 0, scoreHome: result.scoreHome!, scoreAway: result.scoreAway!,
      stage: "group", isHeartMatch: true, isJoker: false,
    })).toBe(0);
  });
});

// ---------- Reminder rendert in DE und HR ----------
describe("Reminder-Mail DE/HR", () => {
  const vars = { alias: "Tormaschine9", matches: 4, missing: 2, url: "https://krm-tipp-arena.vercel.app" };
  test("Deutsch", () => {
    const s = translate("de", "email.reminder.subject", vars);
    const b = translate("de", "email.reminder.body", vars);
    expect(s).toContain("4");
    expect(s).toContain("2");
    expect(b).toContain("Tormaschine9");
    expect(b).not.toMatch(/\{\w+\}/);
  });
  test("Kroatisch", () => {
    const s = translate("hr", "email.reminder.subject", vars);
    const b = translate("hr", "email.reminder.body", vars);
    expect(s).toContain("utakmica");
    expect(b).toContain("Tormaschine9");
    expect(b).not.toMatch(/\{\w+\}/);
  });
});
