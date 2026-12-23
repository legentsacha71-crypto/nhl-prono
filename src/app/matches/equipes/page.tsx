import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import Screen, { ScreenTitle } from "@/components/Screen";
import TeamTables, { type LiveScore, type TeamTable } from "@/components/teams/TeamTables";
import { readChoice } from "@/lib/competitionChoice.server";
import { isLive, type Game } from "@/lib/gameDates";
import { favoriteOf } from "@/lib/light";
import { getUpcomingGames } from "@/lib/nhl";
import { getUpcomingGames as getMagnusUpcomingGames } from "@/lib/magnus";
import { getMagnusStandings, getNhlStandings } from "@/lib/standings";
import type { League } from "@/lib/matchDayTypes";
import { getUnreadCount } from "@/lib/unreadCount";

// Équipes : le classement des championnats, rangé derrière Matchs. Le détail
// d'une équipe (domicile, extérieur, tous ses matchs) est sur sa page.

const TITLES: Record<string, string> = {
  "Conférence de l'Est": "Conférence Est",
  "Conférence de l'Ouest": "Conférence Ouest",
  "Saison régulière": "Ligue Magnus",
};

// Équipes en train de jouer, avec leur score.
function liveScores(league: League, games: Game[]): Record<string, LiveScore> {
  const live: Record<string, LiveScore> = {};
  for (const game of games.filter(isLive)) {
    const home = game.scoreUnavailable ? null : (game.homeTeam.score ?? null);
    const away = game.scoreUnavailable ? null : (game.awayTeam.score ?? null);
    live[`${league}:${game.homeTeam.abbrev}`] = { mine: home, theirs: away };
    live[`${league}:${game.awayTeam.abbrev}`] = { mine: away, theirs: home };
  }
  return live;
}

async function loadFavorite(): Promise<string | null> {
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("favorite_team").eq("id", user.id).maybeSingle();
  return (data?.favorite_team as string | null | undefined) ?? null;
}

export default async function TeamsPage() {
  void getUnreadCount();
  const [choice, favorite, nhl, magnus, nhlGames, magnusGames] = await Promise.all([
    readChoice(),
    loadFavorite(),
    getNhlStandings().catch(() => null),
    getMagnusStandings().catch(() => null),
    getUpcomingGames().catch((): Game[] => []),
    getMagnusUpcomingGames().catch((): Game[] => []),
  ]);

  const tables: TeamTable[] = [
    // Un tableau par conférence, l'Est d'abord.
    ...[...(nhl?.global[0]?.tables ?? [])].reverse().map((t) => ({ league: "nhl" as const, ...t })),
    ...(magnus?.[0]?.tables ?? []).map((t) => ({ league: "magnus" as const, ...t })),
  ].map(({ league, title, rows }) => ({
    league,
    title: TITLES[title] ?? title,
    rows: rows.map(({ rank, zone, abbrev, shortName, gamesPlayed, points }) => ({
      rank,
      qualified: zone === "playoffs",
      abbrev,
      name: shortName,
      played: gamesPlayed,
      points,
    })),
  }));

  return (
    <Screen>
      <ScreenTitle back={{ href: "/matches", label: "Retour aux matchs" }}>Équipes</ScreenTitle>
      <TeamTables
        choice={choice}
        tables={tables}
        favorite={favoriteOf(favorite)}
        live={{ ...liveScores("nhl", nhlGames), ...liveScores("magnus", magnusGames) }}
      />
    </Screen>
  );
}
