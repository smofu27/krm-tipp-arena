import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingFlow } from "@/components/OnboardingFlow";
import type { BonusAnswer, BonusQuestion, Profile, Team } from "@/lib/types";

export default async function OnboardingPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (profile?.alias) redirect("/");

  const [{ data: teams }, { data: questions }, { data: answers }] = await Promise.all([
    supabase.from("teams").select("*").order("name_de"),
    supabase.from("bonus_questions").select("*").order("sort"),
    supabase.from("bonus_answers").select("*").eq("user_id", user.id),
  ]);

  return (
    <OnboardingFlow
      userId={user.id}
      email={user.email ?? ""}
      teams={(teams ?? []) as Team[]}
      questions={(questions ?? []) as BonusQuestion[]}
      answers={(answers ?? []) as BonusAnswer[]}
    />
  );
}
