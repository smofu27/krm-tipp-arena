import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { MehrMenu } from "@/components/MehrMenu";

export default async function MehrPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user!.id).single();

  return <MehrMenu isAdmin={!!profile?.is_admin} />;
}
