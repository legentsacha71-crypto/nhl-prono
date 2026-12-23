import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import Welcome from "@/components/welcome/Welcome";

// Premier écran d'un nouveau joueur (première connexion sans aucun prono,
// voir login dans src/app/login/actions.ts) : le jeu en une démonstration,
// puis son premier prono.
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ ligue?: string }> }) {
  const [user, { ligue }] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) redirect("/login");

  // Arrivé par un lien d'invitation : la ligue qu'il vient de rejoindre.
  const supabase = await createClient();
  const { data: league } = ligue
    ? await supabase.from("leagues").select("name").eq("id", ligue).maybeSingle()
    : { data: null };

  return <Welcome joined={league?.name ?? null} />;
}
