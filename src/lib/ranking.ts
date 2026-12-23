import { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionChoice } from "./competitionChoice";
import type { PlayerPoints } from "./playerPoints";
import { parisWeekBounds, type WeekBounds } from "./rankingWeek";

export type RankingEntry = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  totalPoints: number;
};

type TotalsRow = {
  user_id: string;
  username: string;
  avatar_url: string | null;
  nhl_points: number;
  magnus_points: number;
  week_nhl_points: number;
  week_nhl_count: number;
  week_magnus_points: number;
  week_magnus_count: number;
  last_week_nhl_points: number;
  last_week_nhl_count: number;
  last_week_magnus_points: number;
  last_week_magnus_count: number;
};

// Les totaux sont calculés dans la base (fonction ranking_totals, voir
// supabase/ranking_totals.sql) : une ligne par joueur, quel que soit le
// nombre de pronostics. Télécharger tous les pronostics notés pour les
// additionner ici aurait atteint ~4 Mo par affichage en fin de saison.
// `range` remplace la semaine en cours par une autre période (ligues :
// depuis leur création) ; les colonnes week_* portent alors sur elle.
async function fetchTotals(
  supabase: SupabaseClient,
  {
    userIds,
    now,
    range,
  }: { userIds?: string[]; now?: Date; range?: WeekBounds } = {}
): Promise<TotalsRow[]> {
  const week = range ?? (now ? parisWeekBounds(now, 0) : null);
  const lastWeek = !range && now ? parisWeekBounds(now, 1) : null;
  const { data, error } = await supabase.rpc(
    "ranking_totals",
    // Ce qui n'est pas donné vaut null dans la base.
    {
      p_last_week_start: lastWeek?.start.toISOString(),
      p_week_start: week?.start.toISOString(),
      p_week_end: week?.end.toISOString(),
      p_user_ids: userIds,
    },
    // Simple lecture (GET) : plusieurs totaux partent ensemble. En POST, ils
    // passent l'un après l'autre avec Node 26. Une très grande ligue reste en
    // POST : ses membres ne tiendraient pas dans une adresse.
    { get: (userIds?.length ?? 0) <= 100 },
  );
  if (error) {
    console.error("ranking_totals :", error.message);
    return [];
  }
  return (data ?? []) as TotalsRow[];
}

function toRanking(rows: TotalsRow[], points: (row: TotalsRow) => number): RankingEntry[] {
  return rows
    .map((row) => ({
      userId: row.user_id,
      username: row.username,
      avatarUrl: row.avatar_url ?? null,
      totalPoints: Number(points(row)),
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints);
}

// Place d'un joueur : 1 + le nombre de joueurs qui ont strictement plus de
// points (les ex æquo partagent la même place). null s'il n'est pas classé.
export function rankOf(ranking: RankingEntry[], userId: string): number | null {
  const me = ranking.find((e) => e.userId === userId);
  if (!me) return null;
  return 1 + ranking.filter((e) => e.totalPoints > me.totalPoints).length;
}

// Équipe préférée des joueurs qui en ont une (couleur de leur palet).
async function favoriteTeams(supabase: SupabaseClient, userIds?: string[]): Promise<Map<string, string>> {
  const query = supabase.from("profiles").select("id, favorite_team").not("favorite_team", "is", null);
  const { data } = await (userIds ? query.in("id", userIds) : query);
  return new Map((data ?? []).map((p) => [p.id as string, p.favorite_team as string]));
}

function toPlayer(row: TotalsRow, favorites: Map<string, string>): PlayerPoints {
  return {
    id: row.user_id,
    name: row.username,
    avatarUrl: row.avatar_url ?? null,
    favorite: favorites.get(row.user_id) ?? null,
    nhl: Number(row.nhl_points),
    magnus: Number(row.magnus_points),
    weekNhl: Number(row.week_nhl_points),
    weekMagnus: Number(row.week_magnus_points),
  };
}

const CHOICES: CompetitionChoice[] = ["tout", "nhl", "magnus"];

export type WeekWinners = { ids: string[]; points: number };

// Points de tous les joueurs (ou de `userIds`), saison et semaine en cours,
// et gagnants de la semaine passée pour chaque championnat. Un seul appel à
// la base, plus la couleur des palets.
export async function loadPlayerPoints(
  supabase: SupabaseClient,
  { userIds, now = new Date() }: { userIds?: string[]; now?: Date } = {},
): Promise<{ players: PlayerPoints[]; lastWinners: Record<CompetitionChoice, WeekWinners> }> {
  const [rows, favorites] = await Promise.all([
    fetchTotals(supabase, { userIds, now }),
    favoriteTeams(supabase, userIds),
  ]);
  const winners = (choice: CompetitionChoice): WeekWinners => {
    const points = (r: TotalsRow) =>
      (choice === "magnus" ? 0 : Number(r.last_week_nhl_points)) +
      (choice === "nhl" ? 0 : Number(r.last_week_magnus_points));
    const best = Math.max(0, ...rows.map(points));
    // Ex æquo : trois au maximum.
    return { points: best, ids: best > 0 ? rows.filter((r) => points(r) === best).slice(0, 3).map((r) => r.user_id) : [] };
  };
  return {
    players: rows.map((row) => toPlayer(row, favorites)),
    lastWinners: Object.fromEntries(CHOICES.map((c) => [c, winners(c)])) as Record<CompetitionChoice, WeekWinners>,
  };
}

// Points de la saison de tous les joueurs, maintenant ou tels qu'ils étaient à
// `until` (seuls comptent alors les matchs commencés avant) : ma place sur
// l'accueil et son mouvement de la nuit.
export async function loadSeasonPoints(supabase: SupabaseClient, until?: Date): Promise<PlayerPoints[]> {
  const rows = await fetchTotals(supabase, until && { range: { start: new Date(0), end: until } });
  return rows.map((row) => {
    const player = toPlayer(row, new Map());
    return until ? { ...player, nhl: player.weekNhl, magnus: player.weekMagnus } : player;
  });
}

const FAR_FUTURE = new Date("2100-01-01T00:00:00Z");

// Bonus de saison (Coupe Stanley, meilleur buteur), attribués en fin de
// saison : ils comptent aussi dans les ligues.
async function seasonBonus(
  supabase: SupabaseClient,
  userIds: string[]
): Promise<Map<string, number>> {
  const bonus = new Map<string, number>();
  if (userIds.length === 0) return bonus;
  const results = await Promise.all(
    ["stanley_cup_picks", "top_scorer_picks"].map((table) =>
      supabase
        .from(table)
        .select("user_id, points")
        .in("user_id", userIds)
        .not("points", "is", null)
    )
  );
  for (const { data } of results) {
    for (const row of data ?? []) {
      bonus.set(row.user_id, (bonus.get(row.user_id) ?? 0) + Number(row.points));
    }
  }
  return bonus;
}

export type Competition = "nhl" | "magnus";

// Colonnes de la période (création de la ligue → maintenant, ou semaine)
// pour une compétition.
function rangePoints(row: TotalsRow, competition: Competition): number {
  return Number(competition === "nhl" ? row.week_nhl_points : row.week_magnus_points);
}
function rangeCount(row: TotalsRow, competition: Competition): number {
  return Number(competition === "nhl" ? row.week_nhl_count : row.week_magnus_count);
}

// Membres d'une ligue classés dans chaque compétition ; ceux qui n'y ont
// jamais parié n'y figurent pas.
export type LeagueCompetitionRankings = Record<Competition, { ranking: RankingEntry[] }>;

// Classement d'une ligue, séparé NHL / Ligue Magnus (certains ne parient
// que sur l'une des deux), pour les notifications. Seuls comptent les matchs
// joués depuis la création de la ligue : tout le monde y repart de 0, y
// compris ceux qui la rejoignent plus tard. Les bonus de saison (Coupe
// Stanley, meilleur buteur) comptent en NHL. `until` : classement tel qu'il
// était à cette date (seuls comptent les matchs commencés avant), pour le
// récap du matin.
export async function getLeagueCompetitionRankings(
  supabase: SupabaseClient,
  userIds: string[],
  since: Date,
  until: Date = FAR_FUTURE
): Promise<LeagueCompetitionRankings> {
  const [rows, bonus] = await Promise.all([
    fetchTotals(supabase, { userIds, range: { start: since, end: until } }),
    seasonBonus(supabase, userIds),
  ]);
  const build = (competition: Competition) => {
    const bonusOf = (row: TotalsRow) =>
      competition === "nhl" ? bonus.get(row.user_id) ?? 0 : 0;
    // Joue dans la compétition : un prono noté depuis la création de la
    // ligue, ou des points dans cette compétition sur la saison.
    const plays = (row: TotalsRow) =>
      rangeCount(row, competition) > 0 ||
      Number(competition === "nhl" ? row.nhl_points : row.magnus_points) > 0;
    return { ranking: toRanking(rows.filter(plays), (row) => rangePoints(row, competition) + bonusOf(row)) };
  };
  return { nhl: build("nhl"), magnus: build("magnus") };
}

// Un membre d'une ligue, avec ses points depuis la création de la ligue
// (`row`) et cette semaine (`week`). Les bonus de saison (Coupe Stanley,
// meilleur buteur) comptent en NHL.
function toMember(
  row: TotalsRow,
  week: TotalsRow | undefined,
  favorites: Map<string, string>,
  bonus: Map<string, number>,
): PlayerPoints {
  return {
    ...toPlayer(row, favorites),
    // Avec `range`, les colonnes week_* portent sur la période demandée.
    nhl: rangePoints(row, "nhl") + (bonus.get(row.user_id) ?? 0),
    magnus: rangePoints(row, "magnus"),
    weekNhl: week ? rangePoints(week, "nhl") : 0,
    weekMagnus: week ? rangePoints(week, "magnus") : 0,
  };
}

// Points des membres d'une ligue : tout le monde y part de 0 le jour de sa
// création, y compris ceux qui la rejoignent plus tard.
export async function loadLeaguePoints(
  supabase: SupabaseClient,
  userIds: string[],
  since: Date,
  now: Date = new Date(),
): Promise<PlayerPoints[]> {
  const week = parisWeekBounds(now, 0);
  const [rows, weekRows, bonus, favorites] = await Promise.all([
    fetchTotals(supabase, { userIds, range: { start: since, end: FAR_FUTURE } }),
    fetchTotals(supabase, {
      userIds,
      // La semaine d'une ligue toute neuve commence le jour de sa création.
      range: { start: new Date(Math.max(week.start.getTime(), since.getTime())), end: week.end },
    }),
    seasonBonus(supabase, userIds),
    favoriteTeams(supabase, userIds),
  ]);
  const thisWeek = new Map(weekRows.map((row) => [row.user_id, row]));
  return rows.map((row) => toMember(row, thisWeek.get(row.user_id), favorites, bonus));
}

// La même chose pour plusieurs ligues d'un coup, sans la semaine (affiches de
// Mes ligues, accueil) ; rendu dans le même ordre. `until` : tels qu'ils
// étaient à cette date.
export async function loadLeaguesPoints(
  supabase: SupabaseClient,
  leagues: { memberIds: string[]; createdAt: string }[],
  until: Date = FAR_FUTURE,
): Promise<PlayerPoints[][]> {
  const everyone = [...new Set(leagues.flatMap((l) => l.memberIds))];
  const [rows, bonus, favorites] = await Promise.all([
    Promise.all(
      leagues.map((l) =>
        fetchTotals(supabase, { userIds: l.memberIds, range: { start: new Date(l.createdAt), end: until } }),
      ),
    ),
    seasonBonus(supabase, everyone),
    favoriteTeams(supabase, everyone),
  ]);
  return rows.map((members) => members.map((row) => toMember(row, undefined, favorites, bonus)));
}
