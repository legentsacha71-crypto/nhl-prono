import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import { StageGhost } from "@/components/Ghosts";
import Legal from "@/components/Legal";
import Screen from "@/components/Screen";
import SeasonCountdown from "@/components/SeasonCountdown";
import SocialLinks from "@/components/SocialLinks";
import { Activity, Best, Stage } from "@/components/home/sections";
import { readChoice } from "@/lib/competitionChoice.server";
import { matchDayKey } from "@/lib/gameDates";
import { getRegularSeasonStartDate } from "@/lib/nhl";
import { getUnreadCount } from "@/lib/unreadCount";

// Accueil : une seule chose en vedette (résultats de la nuit, pronos à faire
// ou matchs en direct, voir HomeStage), trois chiffres, puis ce qui se passe
// chez les potes et les meilleurs pronos de la soirée.
export default async function Home() {
  void getUnreadCount();
  const now = new Date();
  const [supabase, user, choice] = await Promise.all([createClient(), getCurrentUser(), readChoice()]);
  if (!user) redirect("/login");

  const [{ data: profile }, seasonStart] = await Promise.all([
    supabase.from("profiles").select("username").eq("id", user.id).maybeSingle(),
    getRegularSeasonStartDate().catch(() => null),
  ]);
  // Compte créé avec Apple / Google sans pseudo encore choisi.
  if (!profile) redirect("/choisir-pseudo");

  return (
    <Screen>
      <Suspense fallback={<StageGhost />}>
        <Stage
          supabase={supabase}
          userId={user.id}
          today={matchDayKey(now.toISOString())}
          now={now}
          choice={choice}
        />
      </Suspense>
      {seasonStart && <SeasonCountdown targetDate={seasonStart} />}
      <Suspense fallback={null}>
        <Activity supabase={supabase} userId={user.id} now={now} />
      </Suspense>
      <Suspense fallback={null}>
        <Best supabase={supabase} now={now} />
      </Suspense>
      <SocialLinks />
      <Legal className="mt-9 px-4" />
    </Screen>
  );
}
