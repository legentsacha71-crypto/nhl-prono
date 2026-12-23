import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import UsernameForm from "@/components/auth/UsernameForm";

// Dernière étape d'une inscription avec Apple / Google : le pseudo affiché
// dans les classements et les ligues.
export default async function ChooseUsernamePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (profile) redirect("/");

  return <UsernameForm />;
}
