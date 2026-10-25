import { headers } from "next/headers";
import { getUpcomingGames } from "@/lib/nhl";
import { getUpcomingGames as getMagnusUpcomingGames } from "@/lib/magnus";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import TopBar from "@/components/TopBar";
import { getUnreadCount } from "@/lib/unreadCount";
import SlidingTabs from "@/components/SlidingTabs";
import LeagueSwitch from "@/components/LeagueSwitch";
import DayStrip from "@/components/DayStrip";
import DayHeading from "@/components/DayHeading";
import DayGames from "@/components/DayGames";
import MatchDayProvider from "@/components/MatchDayProvider";
import StandingsPanel, { type LiveGame } from "@/components/StandingsTable";
import { getMagnusStandings, getNhlStandings, type NhlStandings, type StandingsBlock } from "@/lib/standings";
import { getMagnusTeamForm, getNhlTeamForm, type TeamFormMap } from "@/lib/teamForm";
import { isDayKey, isLive, matchDayKey, type Game } from "@/lib/gameDates";
import { loadDayStats, loadMatchDay } from "@/lib/matchDay";
import type { League } from "@/lib/matchDayTypes";

// Page Matchs : bandeau des jours en haut (façon Flashscore, toute la
// saison), puis pour le jour choisi les matchs NHL ou Ligue Magnus — à
// venir, en direct (avec les points en jeu) ou terminés (avec les points
// gagnés) — et le classement. Le premier jour est rendu ici (?jour=, ou le
// jour par défaut : aujourd'hui s'il reste des matchs à pronostiquer, sinon
// le prochain jour où l'on peut parier) ; les autres sont chargés à la
// demande par MatchDayProvider, sans recharger la page.

// Matchs en cours, par équipe, pour signaler dans le classement les équipes
// en train de jouer (avec le score quand il est connu).
function liveByTeam(games: Game[]): Map<string, LiveGame> {
  const live = new Map<string, LiveGame>();
  for (const game of games) {
    if (!isLive(game)) continue;
    const known = !game.scoreUnavailable;
    const home = known ? (game.homeTeam.score ?? null) : null;
    const away = known ? (game.awayTeam.score ?? null) : null;
    live.set(game.homeTeam.abbrev, { opponent: game.awayTeam.abbrev, teamScore: home, opponentScore: away });
    live.set(game.awayTeam.abbrev, { opponent: game.homeTeam.abbrev, teamScore: away, opponentScore: home });
  }
  return live;
}

export default async function MatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  void getUnreadCount();
  const today = matchDayKey(new Date().toISOString());
  const { jour } = await searchParams;

  const supabasePromise = createClient();
  const userPromise = getCurrentUser();
  const [supabase, user, nhlUpcoming, magnusUpcoming, nhlForm, magnusForm, nhlStandings, magnusStandings] =
    await Promise.all([
      supabasePromise,
      userPromise,
      getUpcomingGames().catch(() => []),
      getMagnusUpcomingGames().catch(() => []),
      getNhlTeamForm().catch((): TeamFormMap => new Map()),
      getMagnusTeamForm().catch((): TeamFormMap => new Map()),
      getNhlStandings().catch((): NhlStandings | null => null),
      getMagnusStandings().catch((): StandingsBlock[] => []),
    ]);

  const [initial, dayStats, profile, myLeagues] = await Promise.all([
    loadMatchDay({ supabase, userId: user?.id ?? null, day: isDayKey(jour) ? jour : null, today }),
    user ? loadDayStats(supabase, user.id) : Promise.resolve({}),
    user
      ? supabase
          .from("profiles")
          .select("is_premium")
          .eq("id", user.id)
          .single()
          .then(({ data }) => data)
      : Promise.resolve(null),
    // Ligues du joueur, pour partager un prono dans leur chat.
    user
      ? supabase
          .from("league_members")
          .select("leagues(id, name)")
          .eq("user_id", user.id)
          .then(({ data }) =>
            (data ?? [])
              .map((row) => row.leagues as unknown as { id: string; name: string } | null)
              .filter((l): l is { id: string; name: string } => !!l),
          )
      : Promise.resolve([]),
  ]);
  const isPremium = profile?.is_premium ?? false;

  // App Android (Play Store) : pas d'achat intégré, donc pas d'upsell
  // Premium. L'appli charge ce site dans la WebView système ("; wv)").
  const userAgent = (await headers()).get("user-agent") ?? "";
  const hidePremiumUpsell = /Android/.test(userAgent) && /; wv\)/.test(userAgent);

  const forms = { nhl: Object.fromEntries(nhlForm), magnus: Object.fromEntries(magnusForm) };

  const tabsFor = (league: League) => [
    {
      key: "matchs",
      label: "Matchs",
      content: (
        <DayGames
          league={league}
          form={forms[league]}
          leagues={myLeagues}
          isPremium={isPremium}
          hidePremiumUpsell={hidePremiumUpsell}
        />
      ),
    },
    {
      key: "classement",
      label: "Classement",
      content:
        league === "nhl" ? (
          <StandingsPanel
            league="nhl"
            views={
              nhlStandings
                ? [
                    { key: "global", label: "Global", blocks: nhlStandings.global },
                    { key: "home", label: "Domicile", blocks: nhlStandings.home, formFilter: "home" },
                    { key: "road", label: "Extérieur", blocks: nhlStandings.road, formFilter: "road" },
                  ]
                : []
            }
            live={liveByTeam(nhlUpcoming)}
            form={nhlForm}
          />
        ) : (
          <StandingsPanel
            league="magnus"
            views={[{ key: "global", label: "Global", blocks: magnusStandings }]}
            live={liveByTeam(magnusUpcoming)}
            form={magnusForm}
          />
        ),
    },
  ];

  return (
    <div className="min-h-screen p-6 pt-28 pb-24">
      <TopBar />
      <MatchDayProvider initial={initial} today={today}>
        <div className="mx-auto w-full max-w-md space-y-4">
          <DayStrip dayStats={dayStats} />

          <div className="relative overflow-hidden rounded-2xl border border-sky-900/40 bg-gradient-to-br from-sky-600/20 via-neutral-900 to-neutral-950 p-5 text-center shadow-xl shadow-black/30">
            <div className="pointer-events-none absolute -right-6 -top-6 text-8xl opacity-10">🏒</div>
            <h1 className="text-3xl font-black italic tracking-tight text-neutral-50">
              Les <span className="text-sky-400">matchs</span>
            </h1>
            <p className="mt-1 text-sm text-neutral-400">Pronostique et grimpe au classement 🥅</p>
            <DayHeading />
          </div>

          <LeagueSwitch
            defaultLeague={initial.nhl.games.length === 0 && initial.magnus.games.length > 0 ? "magnus" : "nhl"}
            nhlContent={<SlidingTabs tabs={tabsFor("nhl")} />}
            magnusContent={<SlidingTabs tabs={tabsFor("magnus")} />}
          />
        </div>
      </MatchDayProvider>
    </div>
  );
}
