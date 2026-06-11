"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface AuditRow { id: number; actor_email: string | null; action: string; entity: string | null; details: unknown; created_at: string; }

export function AdminAudit() {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<AuditRow[]>([]);

  useEffect(() => {
    supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(100)
      .then(({ data }) => setRows((data as AuditRow[]) ?? []));
  }, [supabase]);

  return (
    <div className="card divide-y divide-gray-100">
      {rows.length === 0 && <p className="p-4 text-sm text-gray-400">—</p>}
      {rows.map((r) => (
        <div key={r.id} className="p-3 text-xs">
          <div className="flex justify-between font-semibold">
            <span>{r.action} <span className="text-gray-400 font-normal">{r.entity}</span></span>
            <span className="text-gray-400">{new Date(r.created_at).toLocaleString("de-AT", { timeZone: "Europe/Vienna" })}</span>
          </div>
          <div className="text-gray-500">{r.actor_email}</div>
          {r.details != null && (
            <pre className="mt-1 bg-gray-50 rounded p-1.5 overflow-x-auto text-[10px] leading-tight">
              {JSON.stringify(r.details, null, 1)}
            </pre>
          )}
        </div>
      ))}
    </div>
  );
}
