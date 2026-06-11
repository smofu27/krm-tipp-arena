"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { countdown, hasKickedOff, placeholderText, pointsColor, teamName, viennaTime } from "@/lib/format";
import { basePoints, tipPoints } from "@/lib/scoring";
import { TipsRevealList } from "@/components/TipsRevealList";
import type { Match, Team, Tip } from "@/lib/types";

export function MatchCard({
  match,
  homeTeam,
  awayTeam,
  tip,
  saveState,
  now,
  onChange,
}: {
  match: Match;
  homeTeam: Team | null;
  awayTeam: Team | null;
  tip: Tip | null;
  saveState?: "saving" | "saved" | "error";
  now: Date;
  onChange: (match: Match, tipHome: number, tipAway: number, advanceTeamId: number | null) => void;
}) {
  const { lang, t } = useI18n();
  const [revealOpen, setRevealOpen] = useState(false);

  const kicked = hasKickedOff(match, now);
  const finished = match.status === "finished" && match.score_home != null;
  const live = kicked && !finished;
  const teamsKnown = !!(match.home_team_id && match.away_team_id);
  const cd = countdown(match.kickoff_utc, now);
  const showCountdown = !kicked && cd.totalMs < 2 * 3600000 && cd.totalMs > 0;

  const isKo = match.stage !== "group";
  const drawTip = tip != null && tip.tip_home === tip.tip_away;
  const needsAdvance = isKo && teamsKnown && drawTip;

  const myBase = finished && tip ? basePoints(tip.tip_home, tip.tip_away, match.score_home!, match.score_away!) : null;
  const myPoints = finished && tip
    ? tipPoints({
        tipHome: tip.tip_home, tipAway: tip.tip_away,
        scoreHome: match.score_home!, scoreAway: match.score_away!,
        stage: match.stage, isHeartMatch: match.is_heart_match, isJoker: tip.is_joker,
        advanceTeamId: tip.advance_team_id, winnerTeamId: match.winner_team_id,
      })
    : null;

  function step(side: "home" | "away", delta: 1 | -1) {
    const h = (tip?.tip_home ?? 0) + (side === "home" ? delta : 0);
    const a = (tip?.tip_away ?? 0) + (side === "away" ? delta : 0);
    if (h < 0 || h > 15 || a < 0 || a > 15) return;
    onChange(match, h, a, tip?.advance_team_id ?? null);
  }

  const name = (team: Team | null, ph: string | null) =>
    team ? teamName(team, lang) : placeholderText(ph, lang, t);

  return (
    <div className={`card overflow-hidden ${match.is_heart_match ? "ring-2 ring-amber-300" : ""}`}>
      {/* Kopfzeile */}
      <div className="flex items-center justify-between px-3 pt-2.5 text-xs text-gray-500">
        <span>
          {match.stage === "group"
            ? `${t("tips.group", { letter: match.group_letter ?? "" })} · ${t("tips.matchday", { n: match.matchday ?? "" })}`
            : t(`stage.${match.stage}`)}
          {" · "}{viennaTime(match.kickoff_utc)} {t("common.clock")}
        </span>
        <span className="flex items-center gap-1.5">
          {tip?.is_joker && <span className="font-bold text-purple-600">🃏 ×2</span>}
          {match.is_heart_match && (
            <span className="font-semibold text-amber-600">⭐ {t("tips.heart")} ×2</span>
          )}
        </span>
      </div>

      {/* Status */}
      {(showCountdown || live || finished) && (
        <div className="px-3 pt-1">
          {showCountdown && (
            <span className="text-xs font-bold text-orange-600">
              ⏳ {t("tips.kickoffIn", { time: `${cd.h}h ${String(cd.m).padStart(2, "0")}m` })}
            </span>
          )}
          {live && <span className="text-xs font-bold text-red-600 animate-pulse">● {t("tips.live")}</span>}
          {finished && (
            <span className="text-xs font-semibold text-gray-500">
              {t("tips.finished")}: {match.score_home}:{match.score_away}
              {isKo && match.winner_team_id && (
                <> → {teamName(match.winner_team_id === match.home_team_id ? homeTeam : awayTeam, lang)} ✓</>
              )}
            </span>
          )}
        </div>
      )}

      {/* Teams + Stepper */}
      <div className="px-3 py-3">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Heim */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-2xl flex-none">{homeTeam?.flag_emoji ?? "❔"}</span>
            <span className="font-semibold text-sm leading-tight break-words">{name(homeTeam, match.home_placeholder)}</span>
          </div>

          {/* Tipp-Mitte */}
          <div className="flex flex-col items-center">
            {!kicked && teamsKnown ? (
              <div className="flex items-center gap-1.5">
                <div className="flex flex-col items-center gap-1">
                  <button className="stepper-btn" onClick={() => step("home", 1)} aria-label="+1 Heim">+</button>
                  <span className="text-2xl font-extrabold tabular-nums w-8 text-center">{tip?.tip_home ?? "–"}</span>
                  <button className="stepper-btn" onClick={() => step("home", -1)} disabled={!tip || tip.tip_home === 0} aria-label="−1 Heim">−</button>
                </div>
                <span className="text-xl font-bold text-gray-300">:</span>
                <div className="flex flex-col items-center gap-1">
                  <button className="stepper-btn" onClick={() => step("away", 1)} aria-label="+1 Gast">+</button>
                  <span className="text-2xl font-extrabold tabular-nums w-8 text-center">{tip?.tip_away ?? "–"}</span>
                  <button className="stepper-btn" onClick={() => step("away", -1)} disabled={!tip || tip.tip_away === 0} aria-label="−1 Gast">−</button>
                </div>
              </div>
            ) : (
              <div className="text-center">
                <div className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-lg font-extrabold tabular-nums ${
                  finished && myBase != null ? pointsColor(myBase) : "bg-gray-50 border-gray-200 text-gray-700"
                }`}>
                  {tip ? `${tip.tip_home}:${tip.tip_away}` : t("tips.noTip")}
                </div>
                {finished && myPoints != null && (
                  <div className="text-xs font-bold mt-0.5 text-gray-700">+{myPoints} {lang === "hr" ? "b." : "P."}</div>
                )}
                {!finished && kicked && tip && (
                  <div className="text-xxs text-gray-400 mt-0.5">🔒 {t("tips.locked")}</div>
                )}
              </div>
            )}
            {saveState === "saving" && <span className="text-xxs text-gray-400 mt-1">…</span>}
            {saveState === "saved" && <span className="text-xxs text-krm-600 font-bold mt-1">✓</span>}
            {saveState === "error" && !needsAdvance && <span className="text-xxs text-red-500 mt-1">!</span>}
          </div>

          {/* Gast */}
          <div className="flex items-center gap-2 justify-end min-w-0 text-right">
            <span className="font-semibold text-sm leading-tight break-words">{name(awayTeam, match.away_placeholder)}</span>
            <span className="text-2xl flex-none">{awayTeam?.flag_emoji ?? "❔"}</span>
          </div>
        </div>

        {/* K.o.: Aufsteiger */}
        {!kicked && needsAdvance && (
          <div className="mt-3 rounded-xl bg-orange-50 border border-orange-200 p-3">
            <p className="text-sm font-bold text-orange-800">{t("tips.advance.question")}</p>
            <p className="text-xs text-orange-700 mb-2">{t("tips.advance.help")}</p>
            <div className="grid grid-cols-2 gap-2">
              {[homeTeam, awayTeam].map((team) =>
                team ? (
                  <button
                    key={team.id}
                    onClick={() => onChange(match, tip!.tip_home, tip!.tip_away, team.id)}
                    className={`btn text-sm ${tip?.advance_team_id === team.id ? "bg-krm-600 text-white" : "bg-white border-2 border-gray-200"}`}
                  >
                    {team.flag_emoji} {teamName(team, lang)}
                  </button>
                ) : null
              )}
            </div>
          </div>
        )}
        {!kicked && isKo && teamsKnown && tip && !drawTip && (
          <p className="mt-2 text-xs text-gray-500">
            ✓ {t("tips.advance.auto", { team: teamName(tip.tip_home > tip.tip_away ? homeTeam : awayTeam, lang) })}
          </p>
        )}

        {/* Nach Anstoß: Alle Tipps (Transparenz) */}
        {kicked && teamsKnown && (
          <button
            onClick={() => setRevealOpen((o) => !o)}
            className="mt-2 w-full text-left text-sm font-semibold text-krm-700 min-h-[44px] flex items-center"
          >
            {revealOpen ? `▾ ${t("tips.hideAll")}` : `▸ ${t("tips.showAll")}`}
          </button>
        )}
        {revealOpen && kicked && <TipsRevealList match={match} homeTeam={homeTeam} awayTeam={awayTeam} />}
      </div>
    </div>
  );
}
