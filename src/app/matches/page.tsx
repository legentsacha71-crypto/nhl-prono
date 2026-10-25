import Link from "next/link";
import { headers } from "next/headers";
import {
  getGamesForDay as getNhlGamesForDay,
  getRegularSeasonStartDate,
  getUpcomingGames,
} from "@/lib/nhl";
import {
  getGamesForDay as getMagnusGamesForDay,
  getUpcomingGames as getMagnusUpcomingGames,
} from "@/lib/magnus";
import { getTeamStats, getLeagueAverageGoals, type TeamStats } from "@/lib/nhlStats";
import {
  getTeamStats as getMagnusTeamStats,
  getLeagueAverageGoals as getMagnusLeagueAverageGoals,
} from "@/lib/magnusStats";
import { calculatePointsBreakdown, estimateWinPoints, expectedGoals, scoreProbabilityGrid } from "@/lib/scoring";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import TopBar from "@/components/TopBar";
import { getUnreadCount } from "@/lib/unreadCount";
import SlidingTabs from "@/components/SlidingTabs";
import LeagueSwitch from "@/components/LeagueSwitch";
import DayStrip from "@/components/DayStrip";
import ShareDayButton from "@/components/ShareDayButton";
import StandingsPanel, { type LiveGame } from "@/components/StandingsTable";
import MatchCard, { type CardPrediction, type League, type WinPoints } from "./MatchCard";
import { getMagnusStandings, getNhlStandings, type NhlStandings, type StandingsBlock } from "@/lib/standings";
import { getMagnusTeamForm, getNhlTeamForm, type TeamFormMap } from "@/lib/teamForm";
import { isDayKey, isFinished, isLive, matchDayKey, type Game } from "@/lib/gameDates";

// Page Matchs : bandeau des jours en haut (façon Flashscore, toute la
// saison), puis pour le jour choisi les matchs NHL ou Ligue Magnus — à
// venir, en direct (avec les points en jeu) ou terminés (avec les points
// gagnés) — et le classement. Le jour est dans l'adresse (?jour=AAAA-MM-JJ,
// aujourd'hui par défaut). Voir matchDayKey : les matchs NHL de la nuit
// sont rangés avec la soirée de la veille.

const DAY_TITLE = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

function dayTitle(dayKey: string): string {
  return DAY_TITLE.format(new Date(`${dayKey}T12:00:00Z`));
}

function winPointsFor(game: Game, stats: Map<string, TeamStats>, leagueAvg: number): WinPoints | null {
  const home = stats.get(game.homeTeam.abbrev);
  const away = stats.get(game.awayTeam.abbrev);
  if (!home || !away || !Number.isFinite(leagueAvg)) return null;
  const preview = estimateWinPoints(home, away, leagueAvg);
  return Number.isFinite(preview.homePoints) && Number.isFinite(preview.awayPoints) ? preview : null;
}

// Points en jeu pour un pronostic : bon vainqueur et bonus du score exact,
// calculés comme à la notation (scoring.ts), avec les stats du moment.
function stakesFor(
  game: Game,
  prediction: CardPrediction | undefined,
  stats: Map<string, TeamStats>,
  leagueAvg: number,
): { basePoints: number; bonus: number } | null {
  const home = stats.get(game.homeTeam.abbrev);
  const away = stats.get(game.awayTeam.abbrev);
  if (!prediction || !home || !away || !Number.isFinite(leagueAvg)) return null;
  const { lambdaHome, lambdaAway } = expectedGoals(home, away, leagueAvg);
  if (!Number.isFinite(lambdaHome) || !Number.isFinite(lambdaAway)) return null;
  return calculatePointsBreakdown({
    predictedHome: prediction.home_score,
    predictedAway: prediction.away_score,
    actualHome: prediction.home_score,
    actualAway: prediction.away_score,
    grid: scoreProbabilityGrid(lambdaHome, lambdaAway),
  });
}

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

// Message « Envoyer à mes potes » : les pronos du jour, avec les points
// des matchs terminés.
function shareText(
  league: League,
  dayKey: string,
  games: Game[],
  predictions: Map<number, CardPrediction>,
): string | null {
  const lines: string[] = [];
  let total = 0;
  let allGraded = true;
  for (const game of games) {
    const p = predictions.get(game.id);
    if (!p) continue;
    const line = `${game.homeTeam.abbrev} ${p.home_score}-${p.away_score} ${game.awayTeam.abbrev}`;
    if (isFinished(game) && p.points !== null) {
      total += p.points;
      lines.push(p.is_exact_score ? `${line} 🎯 +${p.points}` : p.points > 0 ? `${line} ✅ +${p.points}` : `${line} ❌`);
    } else {
      allGraded = false;
      lines.push(line);
    }
  }
  if (lines.length === 0) return null;
  const competition = league === "nhl" ? "NHL" : "Ligue Magnus";
  return [
    `🏒 Mes pronos ${competition} du ${dayTitle(dayKey)} :`,
    ...lines,
    ...(allGraded ? [`Total : +${total} pts`] : []),
    "",
    "Viens jouer avec moi sur La Nuit Hockey 👇",
  ].join("\n");
}

function DayGames({
  league,
  dayKey,
  games,
  predictions,
  stats,
  leagueAvg,
  form,
  isPremium,
  hidePremiumUpsell,
  nextDay,
  emptyMessage,
}: {
  league: League;
  dayKey: string;
  games: Game[];
  predictions: Map<number, CardPrediction>;
  stats: Map<string, TeamStats>;
  leagueAvg: number;
  form: TeamFormMap;
  isPremium: boolean;
  hidePremiumUpsell: boolean;
  nextDay: string | null;
  emptyMessage: string;
}) {
  if (games.length === 0) {
    return (
      <div className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-900 p-4 text-center">
        <p className="text-sm text-neutral-400">{emptyMessage}</p>
        {nextDay && (
          <Link
            href={`/matches?jour=${nextDay}`}
            replace
            scroll={false}
            className="inline-block rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-neutral-950 transition-transform active:scale-[0.97]"
          >
            Prochains matchs : {dayTitle(nextDay)}
          </Link>
        )}
      </div>
    );
  }

  const text = shareText(league, dayKey, games, predictions);
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {games.map((game) => {
          const prediction = predictions.get(game.id);
          const upcoming = !isLive(game) && !isFinished(game);
          return (
            <MatchCard
              key={game.id}
              game={game}
              league={league}
              dayKey={dayKey}
              prediction={prediction}
              winPoints={upcoming ? winPointsFor(game, stats, leagueAvg) : null}
              stakes={isLive(game) ? stakesFor(game, prediction, stats, leagueAvg) : null}
              form={form}
              isPremium={isPremium}
              hidePremiumUpsell={hidePremiumUpsell}
            />
          );
        })}
      </ul>
      {text && <ShareDayButton text={text} />}
    </div>
  );
}

// Premier jour de match après `dayKey` parmi les matchs à venir.
function nextGameDay(upcoming: Game[], dayKey: string): string | null {
  const days = upcoming.map((g) => matchDayKey(g.startTimeUTC)).filter((d) => d > dayKey);
  return days.length > 0 ? days.sort()[0] : null;
}

export default async function MatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  void getUnreadCount();
  const today = matchDayKey(new Date().toISOString());
  const { jour } = await searchParams;
  const day = isDayKey(jour) ? jour : today;

  // Toutes les sources en parallèle. .catch() sur chacune : une compétition
  // en panne (ex. liguemagnus.com saturé un soir de matchs) ne doit pas
  // rendre la page entière inaccessible ; elle retombe sur une valeur vide.
  const supabasePromise = createClient();
  const userPromise = getCurrentUser();
  const profilePromise = (async () => {
    const [supabase, user] = await Promise.all([supabasePromise, userPromise]);
    if (!user) return null;
    const { data } = await supabase.from("profiles").select("is_premium").eq("id", user.id).single();
    return data;
  })();
  const [
    nhlGames,
    magnusGames,
    teamStats,
    magnusStats,
    nhlUpcoming,
    magnusUpcoming,
    nhlSeasonStartDate,
    nhlForm,
    magnusForm,
    nhlStandings,
    magnusStandings,
    supabase,
    user,
  ] = await Promise.all([
    getNhlGamesForDay(day, today).catch(() => []),
    getMagnusGamesForDay(day).catch(() => []),
    getTeamStats().catch(() => new Map<string, TeamStats>()),
    getMagnusTeamStats().catch(() => new Map<string, TeamStats>()),
    getUpcomingGames().catch(() => []),
    getMagnusUpcomingGames().catch(() => []),
    getRegularSeasonStartDate().catch(() => null),
    getNhlTeamForm().catch((): TeamFormMap => new Map()),
    getMagnusTeamForm().catch((): TeamFormMap => new Map()),
    getNhlStandings().catch((): NhlStandings | null => null),
    getMagnusStandings().catch((): StandingsBlock[] => []),
    supabasePromise,
    userPromise,
  ]);
  const leagueAvgGoals = getLeagueAverageGoals(teamStats);
  const magnusLeagueAvgGoals = getMagnusLeagueAverageGoals(magnusStats);

  // Les deux compétitions partagent la table `predictions` (plages d'id
  // distinctes, voir src/lib/competition.ts). Les jours pronostiqués
  // marquent le bandeau d'un point.
  const dayGameIds = [...nhlGames, ...magnusGames].map((g) => g.id);
  const [{ data: predictionRows }, { data: predictedRows }, profile] = await Promise.all([
    dayGameIds.length > 0 && user
      ? supabase
          .from("predictions")
          .select("game_id, away_score, home_score, boosted, points, is_exact_score")
          .eq("user_id", user.id)
          .in("game_id", dayGameIds)
      : Promise.resolve({ data: [] }),
    user
      ? supabase
          .from("predictions")
          .select("game_start_time")
          .eq("user_id", user.id)
          .not("game_start_time", "is", null)
          .order("game_start_time", { ascending: false })
          .limit(1000)
      : Promise.resolve({ data: [] }),
    profilePromise,
  ]);

  const predictions = new Map<number, CardPrediction>(
    (predictionRows ?? []).map((p) => [p.game_id as number, p as CardPrediction]),
  );
  const predictedDays = [
    ...new Set((predictedRows ?? []).map((r) => matchDayKey(r.game_start_time as string))),
  ];
  const isPremium = profile?.is_premium ?? false;

  // App Android (Play Store) : pas d'achat intégré, donc pas d'upsell
  // Premium. L'appli charge ce site dans la WebView système ("; wv)").
  const userAgent = (await headers()).get("user-agent") ?? "";
  const hidePremiumUpsell = /Android/.test(userAgent) && /; wv\)/.test(userAgent);

  // getRegularSeasonStartDate() ne renvoie une date que tant que la saison
  // n'a pas commencé : on donne alors la vraie date de reprise.
  const nhlEmpty =
    nhlSeasonStartDate && day < nhlSeasonStartDate
      ? `Pas de match NHL ce jour-là. La saison reprend le ${new Date(nhlSeasonStartDate).toLocaleDateString("fr-FR", {
          day: "numeric",
          month: "long",
          timeZone: "Europe/Paris",
        })}.`
      : "Pas de match NHL ce jour-là.";

  const tabsFor = (league: League) => [
    {
      key: "matchs",
      label: "Matchs",
      content:
        league === "nhl" ? (
          <DayGames
            league="nhl"
            dayKey={day}
            games={nhlGames}
            predictions={predictions}
            stats={teamStats}
            leagueAvg={leagueAvgGoals}
            form={nhlForm}
            isPremium={isPremium}
            hidePremiumUpsell={hidePremiumUpsell}
            nextDay={nextGameDay(nhlUpcoming, day)}
            emptyMessage={nhlEmpty}
          />
        ) : (
          <DayGames
            league="magnus"
            dayKey={day}
            games={magnusGames}
            predictions={predictions}
            stats={magnusStats}
            leagueAvg={magnusLeagueAvgGoals}
            form={magnusForm}
            isPremium={isPremium}
            hidePremiumUpsell={hidePremiumUpsell}
            nextDay={nextGameDay(magnusUpcoming, day)}
            emptyMessage="Pas de match de Ligue Magnus ce jour-là."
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
      <div className="mx-auto w-full max-w-md space-y-4">
        <DayStrip selected={day} today={today} predictedDays={predictedDays} />

        <div className="relative overflow-hidden rounded-2xl border border-sky-900/40 bg-gradient-to-br from-sky-600/20 via-neutral-900 to-neutral-950 p-5 text-center shadow-xl shadow-black/30">
          <div className="pointer-events-none absolute -right-6 -top-6 text-8xl opacity-10">🏒</div>
          <h1 className="text-3xl font-black italic tracking-tight text-neutral-50">
            Les <span className="text-sky-400">matchs</span>
          </h1>
          <p className="mt-1 text-sm text-neutral-400">Pronostique et grimpe au classement 🥅</p>
          {day !== today && <p className="mt-2 text-xs font-medium text-sky-300 first-letter:uppercase">{dayTitle(day)}</p>}
        </div>

        <LeagueSwitch
          defaultLeague={nhlGames.length === 0 && magnusGames.length > 0 ? "magnus" : "nhl"}
          nhlContent={<SlidingTabs key={`nhl-${day}`} tabs={tabsFor("nhl")} />}
          magnusContent={<SlidingTabs key={`magnus-${day}`} tabs={tabsFor("magnus")} />}
        />
      </div>
    </div>
  );
}
