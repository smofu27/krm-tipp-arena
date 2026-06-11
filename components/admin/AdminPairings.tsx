"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { placeholderText, teamName, viennaDateKey, viennaTime } from "@/lib/format";
import type { Match, Team } from "@/lib/types";

/** K.o.-Paarungen: Teams zuweisen, sobald sie feststehen. */
export function AdminPairings({ matches, teams }: { matches: Match[]; teams: Team[] }) {
  const { lang, t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const ko = matches.filter((m) => m.stage !== "group").sort((a, b) => a.id - b.id);
  const [drafts, setDrafts] = useState<Record<number, { h: string; a: string }>>({});
  const [msg, setMsg] = useState<Record<number, string>>({});

  const sorted = [...teams].sort((x, y) => teamName(x, lang).localeCompare(teamName(y, lang)));

  async function save(m: Match) {
    const d = drafts[m.id] ?? { h: m.home_team_id?.toString() ?? "", a: m.away_team_id?.toString() ?? "" };
    const { error } = await supabase.from("matches").update({
      home_team_id: d.h ? Number(d.h) : null,
      away_team_id: d.a ? Number(d.a) : null,
    }).eq("id", m.id);
    setMsg((s) => ({ ...s, [m.id]: error ? `❌ ${error.message}` : "✓" }));
    setTimeout(() => setMsg((s) => ({ ...s, [m.id]: "" })), 2500);
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500 px-1">{t("admin.pairings.help")}</p>
      {ko.map((m) => {
        const d = drafts[m.id] ?? { h: m.home_team_id?.toString() ?? "", a: m.away_team_id?.toString() ?? "" };
        return (
          <div key={m.id} className="card p-3 space-y-2">
            <div className="flex justify-between text-xs text-gray-500">
              <span>#{m.id} · {t(`stage.${m.stage}`)}</span>
              <span>{viennaDateKey(m.kickoff_utc)} {viennaTime(m.kickoff_utc)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["h", "a"] as const).map((side) => (
                <div key={side}>
                  <div className="text-xxs text-gray-400 mb-0.5 truncate">
                    {placeholderText(side === "h" ? m.home_placeholder : m.away_placeholder, lang, t)}
                  </div>
                  <select
                    className="input text-sm"
                    value={d[side]}
                    onChange={(e) => setDrafts((s) => ({ ...s, [m.id]: { ...d, [side]: e.target.value } }))}
                  >
                    <option value="">—</option>
                    {sorted.map((team) => (
                      <option key={team.id} value={team.id}>{team.flag_emoji} {teamName(team, lang)}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button className="btn-primary !min-h-[40px] text-sm flex-1" onClick={() => save(m)}>{t("admin.save")}</button>
              {msg[m.id] && <span className="text-xs font-semibold text-krm-700">{msg[m.id]}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
