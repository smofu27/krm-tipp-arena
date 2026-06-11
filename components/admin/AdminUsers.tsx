"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import type { Profile } from "@/lib/types";

export function AdminUsers() {
  const { t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [users, setUsers] = useState<Profile[]>([]);
  const [msg, setMsg] = useState<Record<string, string>>({});

  useEffect(() => {
    supabase.from("profiles").select("*").order("created_at")
      .then(({ data }) => setUsers((data as Profile[]) ?? []));
  }, [supabase]);

  async function patch(id: string, patchObj: Partial<Profile>, logAction: string) {
    setUsers((u) => u.map((x) => (x.id === id ? { ...x, ...patchObj } : x)));
    const { error } = await supabase.from("profiles").update(patchObj).eq("id", id);
    if (!error) await supabase.rpc("log_admin_action", { p_action: logAction, p_entity: `profile:${id}`, p_details: patchObj as any });
    setMsg((s) => ({ ...s, [id]: error ? `❌ ${error.message}` : "✓" }));
    setTimeout(() => setMsg((s) => ({ ...s, [id]: "" })), 2000);
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500 px-1">{users.length} Nutzer / korisnika</p>
      {users.map((u) => (
        <div key={u.id} className="card p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <input
              className="input !min-h-[40px] !py-1.5 font-semibold flex-1"
              defaultValue={u.alias ?? ""}
              placeholder="(kein Alias)"
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== u.alias) patch(u.id, { alias: v }, "alias_renamed");
              }}
            />
            {msg[u.id] && <span className="text-xs font-semibold text-krm-700 flex-none">{msg[u.id]}</span>}
          </div>
          <div className="text-xs text-gray-500">{u.email} {u.is_admin && <span className="font-bold text-krm-700">· {t("admin.users.admin")}</span>}</div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <select
              className="input !w-auto !min-h-[36px] !py-1 text-sm"
              value={u.department ?? "sonstige"}
              onChange={(e) => patch(u.id, { department: e.target.value as Profile["department"] }, "department_set")}
            >
              {(["produktion", "buero", "sonstige"] as const).map((dep) => (
                <option key={dep} value={dep}>{t(`onboarding.department.${dep}`)}</option>
              ))}
            </select>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" className="w-5 h-5 accent-krm-600" checked={u.pot_optin} disabled />
              Pot
            </label>
            <label className="flex items-center gap-1.5 font-medium">
              <input type="checkbox" className="w-5 h-5 accent-krm-600" checked={u.pot_paid}
                     onChange={(e) => patch(u.id, { pot_paid: e.target.checked }, "pot_paid_set")} />
              {t("admin.users.potPaid")}
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" className="w-5 h-5 accent-krm-600" checked={u.is_active}
                     onChange={(e) => patch(u.id, { is_active: e.target.checked }, "active_toggled")} />
              {t("admin.users.active")}
            </label>
          </div>
        </div>
      ))}
    </div>
  );
}
