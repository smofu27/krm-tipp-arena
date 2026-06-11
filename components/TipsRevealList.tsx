"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { teamName } from "@/lib/format";
import type { Match, Team } from "@/lib/types";

interface PublicTip {
  alias: string;
  tip_home: number;
  tip_away: number;
  advance_team_id: number | null;
  is_joker: boolean;
  points: number | null;
}

/** Tipp-Transparenz: nach Anstoß alle Tipps sichtbar (View tips_public, RLS-sicher). */
export function TipsRevealList({ match, homeTeam, awayTeam }: { match: Match; homeTeam: Team | null; awayTeam: Team | null }) {
  const { lang, t } = useI18n();
  const [rows, setRows] = useState<PublicTip[] | null>(null);

  useEffect(() => {
    createClient()
      .from("tips_public")
      .select("alias, tip_home, tip_away, advance_team_id, is_joker, points")
      .eq("match_id", match.id)
      .order("points", { ascending: false, nullsFirst: false })
      .order("alias")
      .then(({ data }) => setRows((data as PublicTip[]) ?? []));
  }, [match.id]);

  if (rows === null) return <p className="text-sm text-gray-400 py-2">{t("common.loading")}</p>;
  if (rows.length === 0) return <p className="text-sm text-gray-400 py-2">—</p>;

  return (
    <ul className="divide-y divide-gray-100 text-sm">
      {rows.map((row) => (
        <li key={row.alias} className="flex items-center justify-between py-1.5">
          <span className="font-medium truncate">{row.alias}</span>
          <span className="flex items-center gap-2 tabular-nums">
            {row.is_joker && <span title={t("tips.joker")}>🃏</span>}
            {row.advance_team_id && (
              <span className="text-xs text-gray-400">
                → {teamName(row.advance_team_id === match.home_team_id ? homeTeam : awayTeam, lang)}
              </span>
            )}
            <span className="font-bold">{row.tip_home}:{row.tip_away}</span>
            {row.points != null && (
              <span className="text-xs font-bold text-krm-700 w-10 text-right">
                {t("tips.points", { points: row.points })}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
