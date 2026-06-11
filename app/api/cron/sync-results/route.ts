import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import {
  check2022Final, mapResult, mapStage, resolveMatch, stageCensus, teamCode,
  type FdMatch, type OurMatch,
} from "@/lib/fd-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FD_BASE = "https://api.football-data.org/v4";

function authorized(request: Request): boolean {
  const key = request.headers.get("x-cron-key");
  return !!process.env.CRON_SECRET && key === process.env.CRON_SECRET;
}

async function fd(path: string) {
  const res = await fetch(`${FD_BASE}${path}`, {
    headers: { "X-Auth-Token": process.env.FOOTBALL_DATA_KEY ?? "" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`FD_HTTP_${res.status}: ${await res.text()}`);
  return res.json();
}

/**
 * POST /api/cron/sync-results            → Sync (Status, Wertungsstand 90/120 ohne Elfer, Aufsteiger, K.o.-Paarungen)
 * POST /api/cron/sync-results?mode=verify → NUR prüfen, nichts schreiben:
 *   ① 2022-Referenz ARG–FRA (3:3 n. 120, 4:2 i.E., winner ARG) ② Stage-Zensus 2026 ③ DB-Anker.
 */
export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (!process.env.FOOTBALL_DATA_KEY || process.env.FOOTBALL_DATA_KEY === "MANUELL") {
    return NextResponse.json({ ok: false, error: "FOOTBALL_DATA_KEY fehlt/MANUELL — Admin-Panel als Fallback nutzen" }, { status: 400 });
  }

  const mode = new URL(request.url).searchParams.get("mode") ?? "sync";
  const supabase = createServiceClient();
  const report: Record<string, unknown> = { mode, at: new Date().toISOString() };

  try {
    // ---------- DB-Stand laden ----------
    const [{ data: ourMatches }, { data: teams }] = await Promise.all([
      supabase.from("matches").select("id, external_id, stage, kickoff_utc, home_team_id, away_team_id, status, score_home, score_away, winner_team_id, is_heart_match, group_letter"),
      supabase.from("teams").select("id, fifa_code, is_heart_team"),
    ]);
    const ours = (ourMatches ?? []) as (OurMatch & { status: string; score_home: number | null; score_away: number | null; winner_team_id: number | null; is_heart_match: boolean; group_letter: string | null })[];
    const codeToTeamId = new Map<string, number>((teams ?? []).map((t: any) => [t.fifa_code, t.id]));

    // ---------- DB-Anker (immer prüfen, §1 Plausibilität) ----------
    const groupMatches = ours.filter((m) => m.stage === "group");
    const heartIds = new Set((teams ?? []).filter((t: any) => t.is_heart_team).map((t: any) => t.id));
    const heartGroup = groupMatches.filter((m) => heartIds.has(m.home_team_id!) || heartIds.has(m.away_team_id!));
    const opening = ours.find((m) => m.id === 1);
    const final = ours.find((m) => m.stage === "final");
    const anchors = {
      total: ours.length,                                  // 104
      group: groupMatches.length,                          // 72
      groups: new Set(groupMatches.map((m) => m.group_letter)).size, // 12
      heart_group_matches: heartGroup.length,              // 9
      heart_flag_ok: heartGroup.every((m) => m.is_heart_match),
      opening_utc: opening?.kickoff_utc,                   // 2026-06-11T19:00Z = 21:00 MESZ
      final_utc: final?.kickoff_utc,                       // 2026-07-19
      teams: codeToTeamId.size,                            // 48
      heart_teams: [...heartIds].length,                   // 3
    };
    report.db_anchors = anchors;
    const anchorsOk =
      anchors.total === 104 && anchors.group === 72 && anchors.groups === 12 &&
      anchors.heart_group_matches === 9 && anchors.heart_flag_ok &&
      anchors.opening_utc?.startsWith("2026-06-11T19:00") &&
      anchors.final_utc?.startsWith("2026-07-19") && anchors.teams === 48 && anchors.heart_teams === 3;
    if (!anchorsOk) {
      report.ok = false;
      report.error = "DB_ANKER_FEHLGESCHLAGEN — Abbruch, nichts geraten. Bitte Report an Erich.";
      return NextResponse.json(report, { status: 500 });
    }

    // ---------- 2026er-Spiele von der API ----------
    const data = await fd("/competitions/WC/matches");
    const apiMatches = (data.matches ?? []) as FdMatch[];
    report.api_match_count = apiMatches.length;
    report.stage_census = stageCensus(apiMatches);

    // Unbekannte Stages/Teams einsammeln → Abbruch statt Raten
    const unknownStages = Object.keys(report.stage_census as object).filter((s) => {
      try { mapStage(s); return false; } catch { return true; }
    });
    const unknownTeams = new Set<string>();
    for (const m of apiMatches) {
      if (m.homeTeam.name && !teamCode(m.homeTeam.name)) unknownTeams.add(m.homeTeam.name);
      if (m.awayTeam.name && !teamCode(m.awayTeam.name)) unknownTeams.add(m.awayTeam.name);
    }
    report.unknown_stages = unknownStages;
    report.unknown_teams = [...unknownTeams];

    if (mode === "verify") {
      // 2022-Referenzfall (eigene Saison-Abfrage, 1 Call)
      const hist = await fd("/competitions/WC/matches?season=2022");
      const final22 = (hist.matches ?? []).find((m: FdMatch) => mapsToFinal(m));
      report.ref_2022 = final22 ? check2022Final(final22) : { ok: false, detail: "2022-Finale nicht gefunden" };
      report.ok = unknownStages.length === 0 && unknownTeams.size === 0 && (report.ref_2022 as any).ok;
      report.writes = 0;
      return NextResponse.json(report, { status: report.ok ? 200 : 500 });
    }

    if (unknownStages.length > 0 || unknownTeams.size > 0) {
      report.ok = false;
      report.error = "UNBEKANNTE_STAGE_ODER_TEAMS — Abbruch (siehe Report).";
      return NextResponse.json(report, { status: 500 });
    }

    // ---------- Sync ----------
    let linked = 0, updated = 0, paired = 0, corrected = 0;
    const problems: string[] = [];

    for (const api of apiMatches) {
      const { match: our, reason } = resolveMatch(api, ours, codeToTeamId);
      if (!our) { problems.push(`${api.id}: ${reason}`); continue; }

      const patch: Record<string, unknown> = {};
      if (our.external_id !== String(api.id)) { patch.external_id = String(api.id); linked++; }

      // K.o.-Paarungen automatisch befüllen, sobald die API sie fixiert
      const hCode = teamCode(api.homeTeam.name);
      const aCode = teamCode(api.awayTeam.name);
      if (our.stage !== "group") {
        const hid = hCode ? codeToTeamId.get(hCode) ?? null : null;
        const aid = aCode ? codeToTeamId.get(aCode) ?? null : null;
        if (hid && our.home_team_id !== hid) { patch.home_team_id = hid; paired++; }
        if (aid && our.away_team_id !== aid) { patch.away_team_id = aid; paired++; }
      }

      const r = mapResult(api);
      if (r.note) problems.push(`${api.id}: ${r.note}`);
      const ourFull = our as typeof ours[number];
      const wasFinished = ourFull.status === "finished";
      const winnerId =
        r.winnerSide === "home" ? (patch.home_team_id as number | undefined) ?? our.home_team_id
        : r.winnerSide === "away" ? (patch.away_team_id as number | undefined) ?? our.away_team_id
        : null;

      if (r.status !== ourFull.status) patch.status = r.status;
      if (r.scoreHome !== ourFull.score_home) patch.score_home = r.scoreHome;
      if (r.scoreAway !== ourFull.score_away) patch.score_away = r.scoreAway;
      if (our.stage !== "group" && r.status === "finished" && winnerId !== ourFull.winner_team_id) patch.winner_team_id = winnerId;

      if (Object.keys(patch).length === 0) continue;
      const { error } = await supabase.from("matches").update(patch).eq("id", our.id);
      if (error) { problems.push(`${api.id}: DB ${error.message}`); continue; }
      updated++;

      // finished → nachträgliche Korrektur durch die API: zusätzlicher Audit-Eintrag
      if (wasFinished && (patch.score_home !== undefined || patch.score_away !== undefined || patch.winner_team_id !== undefined)) {
        corrected++;
        await supabase.from("audit_log").insert({
          actor_email: "cron@sync-results",
          action: "api_correction_after_finished",
          entity: `match:${our.id}`,
          details: { patch, fd_id: api.id },
        });
      }
    }

    await supabase.from("audit_log").insert({
      actor_email: "cron@sync-results",
      action: "sync_run",
      entity: "matches",
      details: { updated, linked, paired, corrected, problems: problems.slice(0, 20) },
    });

    // Punkte: Views rechnen live — Updates wirken sofort, kein separater Recalc nötig.
    report.ok = problems.length === 0;
    Object.assign(report, { updated, linked, paired, corrected, problems });
    return NextResponse.json(report, { status: 200 });
  } catch (err) {
    report.ok = false;
    report.error = String(err);
    return NextResponse.json(report, { status: 500 });
  }
}

function mapsToFinal(m: FdMatch): boolean {
  try { return mapStage(m.stage) === "final"; } catch { return false; }
}
