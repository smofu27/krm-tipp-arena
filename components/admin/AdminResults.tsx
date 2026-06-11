"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { teamName, viennaTime, viennaDateKey, hasKickedOff } from "@/lib/format";
import type { Match, Team } from "@/lib/types";

/** Ergebnisse eintragen: Gruppe = 90-Min-Stand, K.o. = 120-Min-Stand + Aufsteiger (Pflicht bei Remis). */
export function AdminResults({ matches, teams }: { matches: Match[]; teams: Team[] }) {
  const { lang, t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const teamMap = useMemo(() => new Map(teams.map((tm) => [tm.id, tm])), [teams]);

  const relevant = matches
    .filter((m) => m.home_team_id && m.away_team_id && (hasKickedOff(m) || m.status === "finished"))
    .sort((a, b) => b.kickoff_utc.localeCompare(a.kickoff_utc));

  const [drafts, setDrafts] = useState<Record<number, { h: string; a: string; w: string }>>({});
  const [msg, setMsg] = useState<Record<number, string>>({});

  function draft(m: Match) {
    return drafts[m.id] ?? {
      h: m.score_home?.toString() ?? "", a: m.score_away?.toString() ?? "",
      w: m.winner_team_id?.toString() ?? "",
    };
  }

  async function save(m: Match) {
    const d = draft(m);
    const h = parseInt(d.h, 10);
    const a = parseInt(d.a, 10);
    if (isNaN(h) || isNaN(a) || h < 0 || a < 0) return setMsg((s) => ({ ...s, [m.id]: "⚠️ Score?" }));

    let winner: number | null = null;
    if (m.stage !== "group") {
      winner = h > a ? m.home_team_id : h < a ? m.away_team_id : d.w ? Number(d.w) : null;
      if (!winner) return setMsg((s) => ({ ...s, [m.id]: `⚠️ ${t("admin.results.winner")}` }));
    }

    const { error } = await supabase.from("matches")
      .update({ score_home: h, score_away: a, winner_team_id: winner, status: "finished" })
      .eq("id", m.id);
    setMsg((s) => ({ ...s, [m.id]: error ? `❌ ${error.message}` : t("admin.results.saved") }));
    setTimeout(() => setMsg((s) => ({ ...s, [m.id]: "" })), 3000);
  }

  async function reopen(m: Match) {
    const { error } = await supabase.from("matches")
      .update({ score_home: null, score_away: null, winner_team_id: null, status: "scheduled" })
      .eq("id", m.id);
    if (!error) setMsg((s) => ({ ...s, [m.id]: "↩︎ offen" }));
  }

  if (relevant.length === 0)
    return <p className="card p-6 text-center text-sm text-gray-500">Noch keine angepfiffenen Spiele. / Još nema započetih utakmica.</p>;

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500 px-1">{t("admin.results.help")}</p>
      {relevant.map((m) => {
        const home = teamMap.get(m.home_team_id!);
        const away = teamMap.get(m.away_team_id!);
        const d = draft(m);
        const isDraw = d.h !== "" && d.h === d.a;
        return (
          <div key={m.id} className="card p-3 space-y-2">
            <div className="flex justify-between text-xs text-gray-500">
              <span>#{m.id} · {m.stage === "group" ? `${t("tips.group", { letter: m.group_letter ?? "" })}` : t(`stage.${m.stage}`)}</span>
              <span>{viennaDateKey(m.kickoff_utc)} {viennaTime(m.kickoff_utc)} · {m.status === "finished" ? "✅" : "⏱"}</span>
            </div>
            <div className="grid grid-cols-[1fr_auto_auto_auto_1fr] items-center gap-2">
              <span className="text-sm font-semibold text-right truncate">{home?.flag_emoji} {teamName(home, lang)}</span>
              <input className="input !w-14 text-center font-bold" inputMode="numeric" value={d.h}
                     onChange={(e) => setDrafts((s) => ({ ...s, [m.id]: { ...d, h: e.target.value } }))} />
              <span className="font-bold text-gray-400">:</span>
              <input className="input !w-14 text-center font-bold" inputMode="numeric" value={d.a}
                     onChange={(e) => setDrafts((s) => ({ ...s, [m.id]: { ...d, a: e.target.value } }))} />
              <span className="text-sm font-semibold truncate">{away?.flag_emoji} {teamName(away, lang)}</span>
            </div>
            {m.stage !== "group" && isDraw && (
              <select className="input" value={d.w}
                      onChange={(e) => setDrafts((s) => ({ ...s, [m.id]: { ...d, w: e.target.value } }))}>
                <option value="">{t("admin.results.winner")} …</option>
                <option value={m.home_team_id!}>{teamName(home, lang)}</option>
                <option value={m.away_team_id!}>{teamName(away, lang)}</option>
              </select>
            )}
            <div className="flex items-center gap-2">
              <button className="btn-primary flex-1 !min-h-[40px] text-sm" onClick={() => save(m)}>
                {t("admin.results.save")}
              </button>
              {m.status === "finished" && (
                <button className="btn-ghost !min-h-[40px] text-xs" onClick={() => reopen(m)}>
                  {t("admin.results.reopen")}
                </button>
              )}
              {msg[m.id] && <span className="text-xs font-semibold text-krm-700">{msg[m.id]}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
