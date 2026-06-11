"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import type { Announcement } from "@/lib/types";

export function AdminBanner() {
  const { t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [current, setCurrent] = useState<Announcement | null>(null);
  const [de, setDe] = useState("");
  const [hr, setHr] = useState("");
  const [active, setActive] = useState(true);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(1)
      .then(({ data }) => {
        const a = data?.[0] as Announcement | undefined;
        if (a) { setCurrent(a); setDe(a.text_de); setHr(a.text_hr); setActive(a.active); }
      });
  }, [supabase]);

  async function save() {
    let error;
    if (current) {
      ({ error } = await supabase.from("announcements")
        .update({ text_de: de, text_hr: hr, active }).eq("id", current.id));
    } else {
      ({ error } = await supabase.from("announcements").insert({ text_de: de, text_hr: hr, active }));
    }
    if (!error) await supabase.rpc("log_admin_action", { p_action: "banner_update", p_entity: "announcement", p_details: { de, hr, active } });
    setMsg(error ? `❌ ${error.message}` : "✓");
    setTimeout(() => setMsg(""), 2500);
  }

  return (
    <div className="card p-4 space-y-3">
      <label className="block text-sm font-semibold">
        🇦🇹 {t("admin.banner.de")}
        <textarea className="input mt-1 min-h-[80px]" value={de} onChange={(e) => setDe(e.target.value)} />
      </label>
      <label className="block text-sm font-semibold">
        🇭🇷 {t("admin.banner.hr")}
        <textarea className="input mt-1 min-h-[80px]" value={hr} onChange={(e) => setHr(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="w-5 h-5 accent-krm-600" checked={active} onChange={(e) => setActive(e.target.checked)} />
        {t("admin.banner.active")}
      </label>
      <div className="flex items-center gap-2">
        <button className="btn-primary flex-1" onClick={save}>{t("admin.banner.save")}</button>
        {msg && <span className="text-sm font-semibold text-krm-700">{msg}</span>}
      </div>
    </div>
  );
}
