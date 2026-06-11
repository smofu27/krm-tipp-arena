import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminPanel } from "@/components/admin/AdminPanel";
import type { BonusQuestion, Match, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("profiles").select("is_admin").eq("id", user!.id).single();
  if (!me?.is_admin) redirect("/");

  const [{ data: matches }, { data: teams }, { data: questions }] = await Promise.all([
    supabase.from("matches").select("*").order("kickoff_utc").order("id"),
    supabase.from("teams").select("*").order("name_de"),
    supabase.from("bonus_questions").select("*").order("sort"),
  ]);

  return (
    <AdminPanel
      matches={(matches ?? []) as Match[]}
      teams={(teams ?? []) as Team[]}
      questions={(questions ?? []) as BonusQuestion[]}
    />
  );
}
