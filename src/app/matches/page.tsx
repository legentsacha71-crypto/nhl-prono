import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import Screen from "@/components/Screen";
import MatchDayProvider from "@/components/MatchDayProvider";
import MatchesScreen from "@/components/match/MatchesScreen";
import { getUnreadCount } from "@/lib/unreadCount";
import { isDayKey, matchDayKey, spokenDay } from "@/lib/gameDates";
import { loadDayStats, loadMatchDay } from "@/lib/matchDay";
import { loadPlayer } from "@/lib/player";
import { readChoice } from "@/lib/competitionChoice.server";

// Page Matchs : le premier soir est rendu ici (?jour=, ou le soir par défaut :
// aujourd'hui s'il reste des matchs à pronostiquer, sinon le prochain où l'on
// peut parier) ; les autres sont chargés à la demande par MatchDayProvider,
// sans recharger la page.
export default async function MatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  void getUnreadCount();
  const now = new Date();
  const today = matchDayKey(now.toISOString());
  const { jour } = await searchParams;
  const [supabase, user, choice] = await Promise.all([createClient(), getCurrentUser(), readChoice()]);
  const [initial, dayStats, player] = await Promise.all([
    loadMatchDay({ supabase, userId: user?.id ?? null, day: isDayKey(jour) ? jour : null, today, choice }),
    user ? loadDayStats(supabase, user.id) : Promise.resolve({}),
    loadPlayer(supabase, user?.id ?? null),
  ]);

  return (
    <Screen>
      <MatchDayProvider initial={initial} today={spokenDay(now)}>
        <MatchesScreen choice={choice} dayStats={dayStats} player={player} />
      </MatchDayProvider>
    </Screen>
  );
}
