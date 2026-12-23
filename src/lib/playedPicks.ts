import type { SupabaseClient } from "@supabase/supabase-js";
import { isMagnusGameId } from "./competition";
import { matchDayKey } from "./gameDates";
import { getGameResult } from "./gameResults";
import type { League } from "./matchDayTypes";

// Un prono déjà noté, avec le résultat du match après 60 minutes.
export type PlayedPick = {
  gameId: number;
  league: League;
  // Jour de match (AAAA-MM-JJ) ; null pour de très anciens pronos.
  day: string | null;
  home: string;
  away: string;
  score: readonly [number, number];
  pick: readonly [number, number];
  points: number;
  exact: boolean;
  boosted: boolean;
};

const COLUMNS = "game_id, home_score, away_score, points, is_exact_score, boosted, game_start_time";

type Row = {
  game_id: number;
  home_score: number;
  away_score: number;
  points: number | null;
  is_exact_score: boolean | null;
  boosted: boolean | null;
  game_start_time: string | null;
};

// Le score se lit dans la source du championnat (gardé en cache : le match
// est fini). null : source en panne, la ligne n'est pas montrée.
async function withResult(row: Row): Promise<PlayedPick | null> {
  const result = await getGameResult(row.game_id, { settled: true }).catch(() => null);
  if (!result) return null;
  return {
    gameId: row.game_id,
    league: isMagnusGameId(row.game_id) ? "magnus" : "nhl",
    day: row.game_start_time && matchDayKey(row.game_start_time),
    home: result.homeAbbrev,
    away: result.awayAbbrev,
    score: [result.regulationHomeScore, result.regulationAwayScore],
    pick: [row.home_score, row.away_score],
    points: row.points ?? 0,
    exact: Boolean(row.is_exact_score),
    boosted: Boolean(row.boosted),
  };
}

// Les derniers pronos notés d'un joueur, du plus récent au plus ancien. La
// base ne montre de toute façon ceux des autres qu'une fois notés.
export async function loadPlayedPicks(supabase: SupabaseClient, userId: string, limit = 8): Promise<PlayedPick[]> {
  const { data } = await supabase
    .from("predictions")
    .select(COLUMNS)
    .eq("user_id", userId)
    .not("points", "is", null)
    .order("game_start_time", { ascending: false, nullsFirst: false })
    .limit(limit);
  const picks = await Promise.all(((data ?? []) as Row[]).map(withResult));
  return picks.filter((p) => p !== null);
}

// Le prono qui a rapporté le plus à chacun depuis `since`. Ceux qui n'ont
// encore rien marqué n'y sont pas.
export async function loadBestPicks(
  supabase: SupabaseClient,
  userIds: string[],
  since: Date,
): Promise<Map<string, PlayedPick>> {
  const best = await Promise.all(
    userIds.map(async (userId) => {
      const { data } = await supabase
        .from("predictions")
        .select(COLUMNS)
        .eq("user_id", userId)
        .gt("points", 0)
        .gte("game_start_time", since.toISOString())
        .order("points", { ascending: false })
        .order("game_start_time", { ascending: false })
        .limit(1);
      const row = (data ?? [])[0] as Row | undefined;
      return [userId, row ? await withResult(row) : null] as const;
    }),
  );
  return new Map(best.filter((b): b is [string, PlayedPick] => b[1] !== null));
}

export type PickCounts = { played: number; good: number; exact: number };

// Combien de pronos notés, de bons vainqueurs et de scores exacts : comptés
// par la base, sans télécharger les pronos.
export async function loadPickCounts(supabase: SupabaseClient, userId: string): Promise<PickCounts> {
  const graded = () =>
    supabase
      .from("predictions")
      .select("game_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .not("points", "is", null);
  const [played, good, exact] = await Promise.all([graded(), graded().gt("points", 0), graded().eq("is_exact_score", true)]);
  return { played: played.count ?? 0, good: good.count ?? 0, exact: exact.count ?? 0 };
}
