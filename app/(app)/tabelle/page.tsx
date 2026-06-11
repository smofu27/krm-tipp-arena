import { createClient } from "@/lib/supabase/server";
import { Leaderboard } from "@/components/Leaderboard";
import type { LeaderboardRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TabellePage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: overall } = await supabase
    .from("leaderboard_overall")
    .select("user_id, alias, department, total_points, match_points, bonus_points, exact_count, tips_count, rank")
    .order("rank");

  return <Leaderboard userId={user!.id} initialOverall={(overall ?? []) as LeaderboardRow[]} />;
}
