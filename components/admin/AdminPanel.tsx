"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { AdminResults } from "./AdminResults";
import { AdminPairings } from "./AdminPairings";
import { AdminBonus } from "./AdminBonus";
import { AdminBanner } from "./AdminBanner";
import { AdminUsers } from "./AdminUsers";
import { AdminAudit } from "./AdminAudit";
import type { BonusQuestion, Match, Team } from "@/lib/types";

type Tab = "results" | "pairings" | "bonus" | "banner" | "users" | "audit";

export function AdminPanel({ matches, teams, questions }: { matches: Match[]; teams: Team[]; questions: BonusQuestion[] }) {
  const { t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<Tab>("results");
  const [recalcMsg, setRecalcMsg] = useState(false);

  const tabs: { id: Tab; label: string }[] = [
    { id: "results", label: t("admin.results") },
    { id: "pairings", label: t("admin.pairings") },
    { id: "bonus", label: t("admin.bonus") },
    { id: "banner", label: t("admin.banner") },
    { id: "users", label: t("admin.users") },
    { id: "audit", label: t("admin.audit") },
  ];

  return (
    <div className="px-3 py-4">
      <div className="flex items-center justify-between mb-3 px-1">
        <h1 className="text-xl font-extrabold">🛠️ {t("admin.title")}</h1>
        <div className="flex gap-2">
          <a href="/api/admin/export" className="btn-ghost text-xs !min-h-[36px]">⬇ {t("admin.export")}</a>
          <button
            className="btn-ghost text-xs !min-h-[36px]"
            onClick={async () => {
              await supabase.rpc("log_admin_action", { p_action: "recalc_requested", p_entity: "scores", p_details: {} });
              setRecalcMsg(true);
              setTimeout(() => setRecalcMsg(false), 3000);
            }}
          >
            ↻ {t("admin.recalc")}
          </button>
        </div>
      </div>
      {recalcMsg && <p className="text-xs text-krm-700 font-semibold mb-2 px-1">{t("admin.recalc.done")}</p>}

      <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-3 px-3 mb-2">
        {tabs.map((x) => (
          <button
            key={x.id}
            onClick={() => setTab(x.id)}
            className={`flex-none rounded-full px-3.5 py-2 text-sm font-semibold min-h-[40px] ${
              tab === x.id ? "bg-krm-600 text-white" : "bg-white border border-gray-200 text-gray-600"
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      {tab === "results" && <AdminResults matches={matches} teams={teams} />}
      {tab === "pairings" && <AdminPairings matches={matches} teams={teams} />}
      {tab === "bonus" && <AdminBonus questions={questions} teams={teams} />}
      {tab === "banner" && <AdminBanner />}
      {tab === "users" && <AdminUsers />}
      {tab === "audit" && <AdminAudit />}
    </div>
  );
}
