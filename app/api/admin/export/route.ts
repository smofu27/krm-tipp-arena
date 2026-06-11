import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const csvEscape = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV-Export (nur Admin): Gesamttabelle + alle Tipps in einer Datei. */
export async function GET() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const { data: me } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!me?.is_admin) return NextResponse.json({ ok: false }, { status: 403 });

  const [{ data: lb }, { data: tips }] = await Promise.all([
    supabase.from("leaderboard_overall").select("*").order("rank"),
    supabase.from("tips_public").select("*").order("match_id"),
  ]);

  let csv = "TABELLE\nRang;Alias;Abteilung;Punkte;Spielpunkte;Bonuspunkte;Exakte;Tipps;Schätzfrage\n";
  for (const r of (lb ?? []) as any[]) {
    csv += [r.rank, r.alias, r.department, r.total_points, r.match_points, r.bonus_points,
            r.exact_count, r.tips_count, r.goals_guess].map(csvEscape).join(";") + "\n";
  }
  csv += "\nTIPPS (nach Anstoss oeffentlich)\nSpiel;Alias;TippHeim;TippGast;Joker;Punkte\n";
  for (const r of (tips ?? []) as any[]) {
    csv += [r.match_id, r.alias, r.tip_home, r.tip_away, r.is_joker ? 1 : 0, r.points ?? ""].map(csvEscape).join(";") + "\n";
  }

  return new NextResponse("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="krm-tipparena-export-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
