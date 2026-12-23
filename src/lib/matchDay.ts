import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getGamesForDay as getNhlGamesForDay,
  getRegularSeasonStartDate,
  getSeasonSchedule as getNhlSeasonSchedule,
  getUpcomingGames as getNhlUpcomingGames,
} from "./nhl";
import {
  getGamesForDay as getMagnusGamesForDay,
  getSeasonSchedule as getMagnusSeasonSchedule,
  getUpcomingGames as getMagnusUpcomingGames,
} from "./magnus";
import { getLeagueAverageGoals, getTeamStats, type TeamStats } from "./nhlStats";
import {
  getLeagueAverageGoals as getMagnusLeagueAverageGoals,
  getTeamStats as getMagnusTeamStats,
} from "./magnusStats";
import { expectedGoals } from "./scoring";
import { isFinished, isLive, matchDayKey, type Game } from "./gameDates";
import type { CardPrediction, DayStat, FriendPick, LeagueDay, MatchDay } from "./matchDayTypes";
import type { Odds } from "./odds";
import type { CompetitionChoice } from "./competitionChoice";
import { createAdminClient } from "@/utils/supabase/admin";

// Chargement d'un jour de match de la page Matchs (NHL + Ligue Magnus), côté
// serveur : par la page pour le premier jour affiché, puis par
// /api/match-day quand on change de jour. Chaque source a son .catch() : une
// compétition en panne ne bloque pas l'autre.

// Buts attendus d'un match avec les stats du moment, comme à la notation
// (scoring.ts). Le reste (chances, points, bonus) se calcule sur le téléphone.
function oddsFor(game: Game, stats: Map<string, TeamStats>, leagueAvg: number): Odds | null {
  const home = stats.get(game.homeTeam.abbrev);
  const away = stats.get(game.awayTeam.abbrev);
  if (!home || !away || !Number.isFinite(leagueAvg)) return null;
  const { lambdaHome, lambdaAway } = expectedGoals(home, away, leagueAvg);
  return Number.isFinite(lambdaHome) && Number.isFinite(lambdaAway) ? { home: lambdaHome, away: lambdaAway } : null;
}

// Matchs sur lesquels on peut encore parier : pas commencés, confirmés.
function isOpen(game: Game, now: number): boolean {
  return !game.isProvisional && !isLive(game) && !isFinished(game) && new Date(game.startTimeUTC).getTime() > now;
}

// Premier jour de match après `day` : parmi les matchs à venir, sinon dans
// le calendrier de la saison (jours lointains).
async function nextGameDay(upcoming: Game[], day: string, season: () => Promise<Game[]>): Promise<string | null> {
  const later = (games: Game[]) =>
    games.map((g) => matchDayKey(g.startTimeUTC)).filter((d) => d > day).sort()[0] ?? null;
  return later(upcoming) ?? later(await season().catch(() => []));
}

// Potes du joueur : ses amis et les membres de ses ligues. L'accueil charge
// deux soirées : une seule lecture pour les deux.
const friendIds = cache(async (userId: string): Promise<string[]> => {
  const admin = createAdminClient();
  const [{ data: friendships }, { data: memberships }] = await Promise.all([
    admin
      .from("friendships")
      .select("requester_id, addressee_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
    admin.from("league_members").select("league_id").eq("user_id", userId),
  ]);
  const ids = new Set<string>();
  for (const f of friendships ?? []) ids.add(f.requester_id === userId ? f.addressee_id : f.requester_id);
  const leagueIds = (memberships ?? []).map((m) => m.league_id as string);
  if (leagueIds.length > 0) {
    const { data: mates } = await admin.from("league_members").select("user_id").in("league_id", leagueIds);
    for (const m of mates ?? []) ids.add(m.user_id as string);
  }
  ids.delete(userId);
  return [...ids];
});

// Pronos des potes sur ces matchs. Lus avec le client admin (les règles de
// la base ne montrent les pronos des autres qu'une fois notés), mais révélés
// seulement pour les matchs commencés ; pour les autres, juste leur nombre.
async function loadFriendPicks(
  userId: string,
  games: Game[],
  now: number,
): Promise<{ picks: Map<number, FriendPick[]>; counts: Map<number, number> }> {
  const picks = new Map<number, FriendPick[]>();
  const counts = new Map<number, number>();
  if (games.length === 0) return { picks, counts };
  const friends = await friendIds(userId);
  if (friends.length === 0) return { picks, counts };

  const admin = createAdminClient();
  const [{ data: rows }, { data: profiles }] = await Promise.all([
    admin
      .from("predictions")
      .select("user_id, game_id, home_score, away_score, points, is_exact_score")
      .in("game_id", games.map((g) => g.id))
      .in("user_id", friends),
    admin.from("profiles").select("id, username").in("id", friends),
  ]);
  const username = new Map((profiles ?? []).map((p) => [p.id as string, p.username as string]));
  const started = new Set(
    games.filter((g) => isLive(g) || isFinished(g) || Date.parse(g.startTimeUTC) <= now).map((g) => g.id),
  );
  for (const row of rows ?? []) {
    const gameId = row.game_id as number;
    if (!started.has(gameId)) {
      counts.set(gameId, (counts.get(gameId) ?? 0) + 1);
      continue;
    }
    const list = picks.get(gameId) ?? [];
    list.push({
      userId: row.user_id as string,
      username: username.get(row.user_id as string) ?? "?",
      home: row.home_score as number,
      away: row.away_score as number,
      points: (row.points as number | null) ?? null,
      exact: Boolean(row.is_exact_score),
    });
    picks.set(gameId, list);
  }
  return { picks, counts };
}

type Sources = {
  nhlUpcoming: Game[];
  magnusUpcoming: Game[];
  nhlStats: Map<string, TeamStats>;
  magnusStats: Map<string, TeamStats>;
  nhlSeasonStart: string | null;
};

async function loadSources(): Promise<Sources> {
  const [nhlUpcoming, magnusUpcoming, nhlStats, magnusStats, nhlSeasonStart] = await Promise.all([
    getNhlUpcomingGames().catch(() => []),
    getMagnusUpcomingGames().catch(() => []),
    getTeamStats().catch(() => new Map<string, TeamStats>()),
    getMagnusTeamStats().catch(() => new Map<string, TeamStats>()),
    getRegularSeasonStartDate().catch(() => null),
  ]);
  return { nhlUpcoming, magnusUpcoming, nhlStats, magnusStats, nhlSeasonStart };
}

async function gamesOf(day: string, today: string): Promise<{ nhl: Game[]; magnus: Game[] }> {
  const [nhl, magnus] = await Promise.all([
    getNhlGamesForDay(day, today).catch(() => []),
    getMagnusGamesForDay(day).catch(() => []),
  ]);
  return { nhl, magnus };
}

// Jour affiché à l'ouverture de la page : aujourd'hui s'il reste des matchs
// à pronostiquer ou en cours, sinon le prochain jour où l'on peut parier.
function defaultDay(today: string, todayGames: Game[], upcoming: Game[], now: number): string {
  if (todayGames.some((g) => isLive(g) || isOpen(g, now))) return today;
  const next = upcoming
    .filter((g) => isOpen(g, now))
    .map((g) => matchDayKey(g.startTimeUTC))
    .filter((d) => d > today)
    .sort()[0];
  return next ?? today;
}

export async function loadMatchDay({
  supabase,
  userId,
  day: requested,
  today,
  choice = "tout",
}: {
  supabase: SupabaseClient;
  userId: string | null;
  // null : le jour par défaut (voir defaultDay).
  day: string | null;
  today: string;
  // Championnat suivi par le joueur : le jour par défaut est un soir où il y
  // joue. Les matchs des deux championnats sont renvoyés dans tous les cas.
  choice?: CompetitionChoice;
}): Promise<MatchDay> {
  const now = Date.now();
  const [sources, firstGames] = await Promise.all([loadSources(), gamesOf(requested ?? today, today)]);
  const followed = (nhl: Game[], magnus: Game[]) => [
    ...(choice === "magnus" ? [] : nhl),
    ...(choice === "nhl" ? [] : magnus),
  ];
  const day =
    requested ??
    defaultDay(
      today,
      followed(firstGames.nhl, firstGames.magnus),
      followed(sources.nhlUpcoming, sources.magnusUpcoming),
      now,
    );
  const games = day === (requested ?? today) ? firstGames : await gamesOf(day, today);

  const ids = [...games.nhl, ...games.magnus].map((g) => g.id);
  const [{ data: rows }, friendData] = await Promise.all([
    userId && ids.length > 0
      ? supabase
          .from("predictions")
          .select("game_id, away_score, home_score, boosted, points, is_exact_score, base_points, bonus_points, updated_at")
          .eq("user_id", userId)
          .in("game_id", ids)
      : Promise.resolve({ data: [] }),
    userId
      ? loadFriendPicks(userId, [...games.nhl, ...games.magnus], now).catch(() => null)
      : Promise.resolve(null),
  ]);
  const predictions = new Map<number, CardPrediction>(
    (rows ?? []).map((p) => [p.game_id as number, p as CardPrediction]),
  );

  const build = async (
    list: Game[],
    stats: Map<string, TeamStats>,
    leagueAvg: number,
    upcoming: Game[],
    season: () => Promise<Game[]>,
    emptyMessage: string,
  ): Promise<LeagueDay> => {
    const out: LeagueDay = {
      games: list,
      predictions: {},
      odds: {},
      friends: {},
      friendCounts: {},
      nextDay: null,
      emptyMessage,
    };
    for (const game of list) {
      const prediction = predictions.get(game.id);
      if (prediction) out.predictions[game.id] = prediction;
      const friendPicks = friendData?.picks.get(game.id);
      if (friendPicks) out.friends[game.id] = friendPicks;
      const friendCount = friendData?.counts.get(game.id);
      if (friendCount) out.friendCounts[game.id] = friendCount;
      if (!isFinished(game)) {
        const odds = oddsFor(game, stats, leagueAvg);
        if (odds) out.odds[game.id] = odds;
      }
    }
    if (list.length === 0) out.nextDay = await nextGameDay(upcoming, day, season);
    return out;
  };

  const nhlEmpty =
    sources.nhlSeasonStart && day < sources.nhlSeasonStart
      ? `Pas de match NHL ce jour-là. La saison reprend le ${new Date(sources.nhlSeasonStart).toLocaleDateString(
          "fr-FR",
          { day: "numeric", month: "long", timeZone: "Europe/Paris" },
        )}.`
      : "Pas de match NHL ce jour-là.";

  const [nhl, magnus] = await Promise.all([
    build(
      games.nhl,
      sources.nhlStats,
      getLeagueAverageGoals(sources.nhlStats),
      sources.nhlUpcoming,
      getNhlSeasonSchedule,
      nhlEmpty,
    ),
    build(
      games.magnus,
      sources.magnusStats,
      getMagnusLeagueAverageGoals(sources.magnusStats),
      sources.magnusUpcoming,
      getMagnusSeasonSchedule,
      "Pas de match de Ligue Magnus ce jour-là.",
    ),
  ]);
  return { day, at: now, nhl, magnus };
}

// Bilan de chaque jour pronostiqué par le joueur, pour le bandeau des jours.
export async function loadDayStats(supabase: SupabaseClient, userId: string): Promise<Record<string, DayStat>> {
  const { data } = await supabase
    .from("predictions")
    .select("game_start_time, points, is_exact_score")
    .eq("user_id", userId)
    .not("game_start_time", "is", null)
    .order("game_start_time", { ascending: false })
    .limit(1000);
  const stats: Record<string, DayStat> = {};
  for (const row of data ?? []) {
    const day = matchDayKey(row.game_start_time as string);
    const stat = (stats[day] ??= { count: 0, graded: 0, good: 0, points: 0, exact: 0 });
    stat.count += 1;
    if (row.points !== null) {
      stat.graded += 1;
      stat.points += Number(row.points);
      if (Number(row.points) > 0) stat.good += 1;
      if (row.is_exact_score) stat.exact += 1;
    }
  }
  return stats;
}
