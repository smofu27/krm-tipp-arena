import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendMail } from "@/lib/mailer";
import { translate, type Lang } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Täglicher Reminder 07:00 MESZ (Vercel Cron: "0 5 * * *" UTC).
 * Nur an User mit email_reminders=true UND ungetippten Spielen in den nächsten 24 h.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const supabase = createServiceClient();
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 3600000);

  const { data: upcoming } = await supabase
    .from("matches")
    .select("id")
    .gt("kickoff_utc", now.toISOString())
    .lte("kickoff_utc", in24h.toISOString())
    .not("home_team_id", "is", null)
    .not("away_team_id", "is", null);
  const upcomingIds: number[] = (upcoming ?? []).map((m: { id: number }) => m.id);
  if (upcomingIds.length === 0) return NextResponse.json({ ok: true, sent: 0, reason: "no matches" });

  const { data: users } = await supabase
    .from("profiles")
    .select("id, email, alias, language")
    .eq("email_reminders", true)
    .eq("is_active", true)
    .not("alias", "is", null);

  const url = process.env.NEXT_PUBLIC_SITE_URL ?? "https://krm-tipparena.vercel.app";
  let sent = 0;

  for (const u of users ?? []) {
    const { data: tips } = await supabase
      .from("tips").select("match_id").eq("user_id", u.id).in("match_id", upcomingIds);
    const missing = upcomingIds.length - (tips?.length ?? 0);
    if (missing <= 0) continue;

    const lang = (u.language as Lang) ?? "de";
    const ok = await sendMail(
      u.email,
      translate(lang, "email.reminder.subject", { matches: upcomingIds.length, missing }),
      translate(lang, "email.reminder.body", { alias: u.alias, matches: upcomingIds.length, missing, url })
    );
    if (ok) sent++;
  }

  return NextResponse.json({ ok: true, matches: upcomingIds.length, sent });
}
