import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { I18nProvider, type Lang } from "@/lib/i18n";
import { AppShell } from "@/components/AppShell";
import type { Announcement, Profile } from "@/lib/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (!profile) redirect("/login");
  if (!profile.alias) redirect("/onboarding");

  const { data: announcements } = await supabase
    .from("announcements").select("*").eq("active", true).order("created_at", { ascending: false }).limit(1);

  return (
    <I18nProvider initialLang={(profile.language as Lang) ?? "de"}>
      <AppShell profile={profile} announcement={(announcements?.[0] as Announcement) ?? null}>
        {children}
      </AppShell>
    </I18nProvider>
  );
}
