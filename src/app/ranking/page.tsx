import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import Screen, { ScreenTitle } from "@/components/Screen";
import RankingScreen from "@/components/ranking/RankingScreen";
import { readChoice } from "@/lib/competitionChoice.server";
import { formatPoints } from "@/lib/formatPoints";
import { loadPlayerPoints } from "@/lib/ranking";
import { getUnreadCount } from "@/lib/unreadCount";

// Classement : tous les joueurs de l'appli. Celui des équipes est derrière
// Matchs, celui des potes dans Ligues.
export default async function RankingPage() {
  void getUnreadCount();
  const [supabase, user, choice] = await Promise.all([createClient(), getCurrentUser(), readChoice()]);
  if (!user) redirect("/login");
  const { players, lastWinners } = await loadPlayerPoints(supabase);

  return (
    <Screen>
      <ScreenTitle aside={`${formatPoints(players.length)} joueurs`}>Classement</ScreenTitle>
      <RankingScreen
        players={players.filter((p) => p.id === user.id || p.nhl + p.magnus > 0)}
        total={players.length}
        me={user.id}
        choice={choice}
        lastWinners={lastWinners}
      />
    </Screen>
  );
}
