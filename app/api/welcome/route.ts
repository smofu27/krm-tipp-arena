import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendMail } from "@/lib/mailer";
import { translate, type Lang } from "@/lib/i18n";

/** Willkommensmail nach abgeschlossenem Onboarding — in der Sprache des Users. */
export async function POST() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles").select("alias, language, email").eq("id", user.id).single();
  if (!profile?.alias) return NextResponse.json({ ok: false }, { status: 400 });

  const lang = (profile.language as Lang) ?? "de";
  const url = process.env.NEXT_PUBLIC_SITE_URL ?? "https://krm-tipparena.vercel.app";
  const sent = await sendMail(
    profile.email,
    translate(lang, "email.welcome.subject"),
    translate(lang, "email.welcome.body", { alias: profile.alias, url })
  );
  return NextResponse.json({ ok: true, sent });
}
