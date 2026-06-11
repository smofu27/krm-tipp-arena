import { createClient } from "@/lib/supabase/server";
import { MatchList } from "@/components/MatchList";
import type { Match, Team, Tip } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TippenPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [{ data: matches }, { data: teams }, { data: tips }] = await Promise.all([
    supabase.from("matches").select("*").order("kickoff_utc").order("id"),
    supabase.from("teams").select("*"),
    supabase.from("tips").select("*").eq("user_id", user!.id),
  ]);

  return (
    <MatchList
      userId={user!.id}
      matches={(matches ?? []) as Match[]}
      teams={(teams ?? []) as Team[]}
      initialTips={(tips ?? []) as Tip[]}
    />
  );
}
