"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { viennaDateKey, viennaDayLabel, hasKickedOff } from "@/lib/format";
import { MatchCard } from "@/components/MatchCard";
import type { Match, Team, Tip } from "@/lib/types";

export function MatchList({
  userId,
  matches,
  teams,
  initialTips,
}: {
  userId: string;
  matches: Match[];
  teams: Team[];
  initialTips: Tip[];
}) {
  const { lang, t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const teamMap = useMemo(() => new Map(teams.map((tm) => [tm.id, tm])), [teams]);

  const [tips, setTips] = useState<Map<number, Tip>>(
    () => new Map(initialTips.map((tip) => [tip.match_id, tip]))
  );
  const [saveState, setSaveState] = useState<Map<number, "saving" | "saved" | "error">>(new Map());
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const saveTip = useCallback(
    (match: Match, tipHome: number, tipAway: number, advanceTeamId: number | null) => {
      const existing = tips.get(match.id);
      const optimistic: Tip = {
        user_id: userId, match_id: match.id, tip_home: tipHome, tip_away: tipAway,
        advance_team_id:
          match.stage === "group" ? null
          : tipHome > tipAway ? match.home_team_id
          : tipHome < tipAway ? match.away_team_id
          : advanceTeamId,
        is_joker: existing?.is_joker ?? false,
        updated_at: new Date().toISOString(),
      };
      setTips((m) => new Map(m).set(match.id, optimistic));
      setSaveState((m) => new Map(m).set(match.id, "saving"));

      clearTimeout(timers.current.get(match.id));
      timers.current.set(
        match.id,
        setTimeout(async () => {
          // Bei K.o.-Remis ohne Aufsteiger-Wahl: noch nicht speichern (Pflichtfeld)
          if (match.stage !== "group" && tipHome === tipAway && !optimistic.advance_team_id
              && match.home_team_id && match.away_team_id) {
            setSaveState((m) => new Map(m).set(match.id, "error"));
            return;
          }
          const { error } = await supabase.from("tips").upsert({
            user_id: userId, match_id: match.id,
            tip_home: optimistic.tip_home, tip_away: optimistic.tip_away,
            advance_team_id: optimistic.advance_team_id, is_joker: optimistic.is_joker,
          });
          setSaveState((m) => new Map(m).set(match.id, error ? "error" : "saved"));
        }, 500)
      );
    },
    [supabase, tips, userId]
  );

  // Nur Spiele mit feststehenden Teams sind tippbar; Platzhalter-K.o.-Spiele werden gezeigt, aber gesperrt
  const tippable = matches.filter((m) => m.home_team_id && m.away_team_id);
  const openMatches = tippable.filter((m) => !hasKickedOff(m, now));
  const tippedOpen = openMatches.filter((m) => tips.has(m.id)).length;

  const byDay = useMemo(() => {
    const groups = new Map<string, Match[]>();
    for (const m of matches) {
      const key = viennaDateKey(m.kickoff_utc);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(m);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [matches]);

  const firstOpenRef = useRef<HTMLDivElement>(null);
  const firstOpenUntipped = openMatches.find((m) => !tips.has(m.id));

  function jumpToNext() {
    document.getElementById(`match-${firstOpenUntipped?.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="px-3 py-4 space-y-6">
      {/* Fortschritt + Sprung-Button */}
      <div className="sticky top-14 z-20 -mx-3 px-3 py-2 bg-gray-50/95 backdrop-blur border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex justify-between text-xs font-semibold text-gray-600 mb-1">
              <span>{t("tips.progress", { done: tippedOpen, total: openMatches.length })}</span>
            </div>
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-krm-500 transition-all"
                style={{ width: openMatches.length ? `${(tippedOpen / openMatches.length) * 100}%` : "100%" }}
              />
            </div>
          </div>
          {firstOpenUntipped ? (
            <button onClick={jumpToNext} className="btn-secondary text-sm flex-none">
              {t("tips.nextOpen")} ↓
            </button>
          ) : (
            <span className="text-sm font-semibold text-krm-700">{t("tips.allDone")}</span>
          )}
        </div>
      </div>

      {byDay.map(([dateKey, dayMatches]) => (
        <section key={dateKey}>
          <h2 className="text-sm font-bold uppercase tracking-wide text-gray-500 mb-2 px-1">
            {viennaDayLabel(dateKey, lang, t)}
          </h2>
          <div className="space-y-3">
            {dayMatches.map((match) => (
              <div key={match.id} id={`match-${match.id}`} ref={match.id === firstOpenUntipped?.id ? firstOpenRef : undefined}>
                <MatchCard
                  match={match}
                  homeTeam={match.home_team_id ? teamMap.get(match.home_team_id) ?? null : null}
                  awayTeam={match.away_team_id ? teamMap.get(match.away_team_id) ?? null : null}
                  tip={tips.get(match.id) ?? null}
                  saveState={saveState.get(match.id)}
                  now={now}
                  onChange={saveTip}
                />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
