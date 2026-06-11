import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { runDailyReminder } from "@/lib/reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Bestehender Vercel-Cron (vercel.json, 05:00 UTC = 07:00 MESZ).
 * Logik liegt in lib/reminders.ts — identisch mit POST /api/cron/daily-reminder.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = await runDailyReminder(createServiceClient());
  return NextResponse.json({ ok: true, ...result });
}
