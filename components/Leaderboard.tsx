"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { tournamentWeek } from "@/lib/scoring";
import type { LeaderboardRow } from "@/lib/types";

type View = "overall" | "week" | "group" | "ko" | "department" | "pot";

interface SimpleRow { user_id?: string; alias?: string; department?: string; points?: number;
  exact_count?: number; rank: number; member_count?: number; avg_points?: number; week?: number; }

export function Leaderboard({ userId, initialOverall }: { userId: string; initialOverall: LeaderboardRow[] }) {
  const { t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [view, setView] = useState<View>("overall");
  const [week, setWeek] = useState<number>(() => tournamentWeek(new Date()));
  const [rows, setRows] = useState<SimpleRow[]>(initialOverall as unknown as SimpleRow[]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      let data: SimpleRow[] = [];
      if (view === "overall") {
        data = initialOverall as unknown as SimpleRow[];
      } else if (view === "week") {
        const res = await supabase.from("leaderboard_week").select("*").eq("week", week).order("rank");
        data = (res.data as SimpleRow[]) ?? [];
      } else if (view === "group" || view === "ko") {
        const res = await supabase.from("leaderboard_phase").select("*").eq("phase_class", view === "group" ? "group" : "ko").order("rank");
        data = (res.data as SimpleRow[]) ?? [];
      } else if (view === "department") {
        const res = await supabase.from("leaderboard_department").select("*").order("rank");
        data = (res.data as SimpleRow[]) ?? [];
      } else {
        const res = await supabase.from("pot_week_winners").select("*").eq("week", week).order("pot_rank");
        data = ((res.data ?? []) as any[]).map((r) => ({ ...r, rank: r.pot_rank })) as SimpleRow[];
      }
      if (!cancelled) { setRows(data); setLoading(false); }
    }
    load();
    return () => { cancelled = true; };
  }, [view, week, supabase, initialOverall]);

  const tabs: { id: View; label: string }[] = [
    { id: "overall", label: t("table.overall") },
    { id: "week", label: t("table.week") },
    { id: "group", label: t("table.group_phase") },
    { id: "ko", label: t("table.ko") },
    { id: "department", label: t("table.department") },
    { id: "pot", label: t("table.pot") },
  ];

  const medal = (rank: number) => (rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `${rank}.`);

  return (
    <div className="px-3 py-4">
      <h1 className="text-xl font-extrabold mb-3 px-1">🏆 {t("table.title")}</h1>

      <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-3 px-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setView(tab.id)}
            className={`flex-none rounded-full px-3.5 py-2 text-sm font-semibold min-h-[40px] ${
              view === tab.id ? "bg-krm-600 text-white" : "bg-white border border-gray-200 text-gray-600"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {(view === "week" || view === "pot") && (
        <div className="flex gap-1.5 py-2">
          {[1, 2, 3, 4, 5, 6].map((w) => (
            <button
              key={w}
              onClick={() => setWeek(w)}
              className={`w-10 h-10 rounded-lg text-sm font-bold ${week === w ? "bg-krm-600 text-white" : "bg-white border border-gray-200 text-gray-600"}`}
            >
              W{w}
            </button>
          ))}
        </div>
      )}

      <div className="card overflow-hidden mt-1">
        {loading ? (
          <p className="p-6 text-center text-gray-400">{t("common.loading")}</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">{t("table.empty")}</p>
        ) : view === "department" ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-gray-400 border-b">
                <th className="px-3 py-2">{t("table.rank")}</th>
                <th className="px-2 py-2">{t("table.department")}</th>
                <th className="px-2 py-2 text-right">Ø {t("table.points")}</th>
                <th className="px-3 py-2 text-right">👥</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.department} className="border-b border-gray-50">
                  <td className="px-3 py-2.5 font-bold">{medal(row.rank)}</td>
                  <td className="px-2 py-2.5 font-semibold capitalize">{t(`onboarding.department.${row.department}`)}</td>
                  <td className="px-2 py-2.5 text-right font-bold tabular-nums">{row.avg_points}</td>
                  <td className="px-3 py-2.5 text-right text-gray-500 tabular-nums">{row.member_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-gray-400 border-b">
                <th className="px-3 py-2">{t("table.rank")}</th>
                <th className="px-2 py-2">{t("table.player")}</th>
                <th className="px-2 py-2 text-right">{t("table.points")}</th>
                <th className="px-3 py-2 text-right">{t("table.exact")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const me = row.user_id === userId;
                const pts = (row as any).total_points ?? row.points ?? 0;
                return (
                  <tr key={`${row.user_id}-${row.rank}`}
                      className={`border-b border-gray-50 ${me ? "bg-krm-50 sticky top-[7.5rem] bottom-14 z-10 shadow-sm" : ""}`}>
                    <td className="px-3 py-2.5 font-bold w-12">{medal(row.rank)}</td>
                    <td className="px-2 py-2.5 font-semibold truncate max-w-[10rem]">
                      {row.alias} {me && <span className="text-xxs font-bold text-krm-700 bg-krm-100 rounded px-1 py-0.5 ml-1">{t("table.you")}</span>}
                    </td>
                    <td className="px-2 py-2.5 text-right font-extrabold tabular-nums">{pts}</td>
                    <td className="px-3 py-2.5 text-right text-gray-500 tabular-nums">{row.exact_count ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="text-xs text-gray-400 mt-2 px-1">{t("table.tiebreak.note")}</p>
    </div>
  );
}
