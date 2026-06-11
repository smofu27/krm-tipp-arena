import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { runDailyReminder } from "@/lib/reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST mit Header `x-cron-key` — für externe Scheduler (pg_cron / n8n / cron-job.org). */
export async function POST(request: Request) {
  const key = request.headers.get("x-cron-key");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const result = await runDailyReminder(createServiceClient());
  return NextResponse.json({ ok: true, ...result });
}
