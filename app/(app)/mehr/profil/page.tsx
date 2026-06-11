import { createClient } from "@/lib/supabase/server";
import { ProfileView } from "@/components/ProfileView";
import type { BonusAnswer, BonusQuestion, Profile, Team, Tip } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ProfilPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [{ data: profile }, { data: lb }, { data: questions }, { data: answers }, { data: teams }, { data: jokerTips }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user!.id).single<Profile>(),
      supabase.from("leaderboard_overall").select("*").eq("user_id", user!.id).maybeSingle(),
      supabase.from("bonus_questions").select("*").order("sort"),
      supabase.from("bonus_answers").select("*").eq("user_id", user!.id),
      supabase.from("teams").select("*"),
      supabase.from("tips").select("*, matches!inner(phase)").eq("user_id", user!.id).eq("is_joker", true),
    ]);

  return (
    <ProfileView
      profile={profile!}
      stats={lb as any}
      questions={(questions ?? []) as BonusQuestion[]}
      answers={(answers ?? []) as BonusAnswer[]}
      teams={(teams ?? []) as Team[]}
      jokerPhases={((jokerTips ?? []) as any[]).map((j) => j.matches.phase as number)}
    />
  );
}
