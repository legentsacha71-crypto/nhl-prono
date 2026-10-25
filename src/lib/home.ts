import type { SupabaseClient } from "@supabase/supabase-js";
import { getRanking, getRankingUntil, mainCompetition, rankOf } from "./ranking";
import { leaguesOf, snapshotLeagues } from "./leagueMoves";
import { parisLastNightStart } from "./rankingWeek";
import { addDays } from "./gameDates";
import { EXACT_EVENT_PREFIX, toChatMessage, MESSAGE_COLUMNS } from "./leagueChat";
import type { DayStat } from "./matchDayTypes";

// Données des cartes de l'accueil : « Ta place » (classement général et
// ligues, avec le mouvement depuis la nuit dernière), l'activité des potes
// et la série de soirées réussies.

export type Place = { rank: number; total: number; change: number };
export type LeaguePlace = Place & { id: string; name: string };

// change > 0 : places gagnées depuis la nuit dernière.
function place(before: number | null, now: number | null, total: number): Place | null {
  if (now === null) return null;
  return { rank: now, total, change: before === null ? 0 : before - now };
}

export async function loadPlaces(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ general: Place | null; leagues: LeaguePlace[] }> {
  const nightStart = parisLastNightStart();
  // Classement général et classements des ligues en parallèle.
  const generalPromise = Promise.all([getRanking(supabase), getRankingUntil(supabase, nightStart)]).then(
    // Tous les joueurs inscrits, comme dans l'appli (ceux à 0 point
    // partagent la dernière place).
    ([now, before]) => place(rankOf(before, userId), rankOf(now, userId), now.length),
  );
  const leaguesPromise = leaguesOf(supabase, [userId]).then(async (leagues) => {
    const mine = leagues.filter((l) => l.memberIds.includes(userId));
    const [after, earlier] = await Promise.all([
      snapshotLeagues(supabase, mine),
      snapshotLeagues(supabase, mine, nightStart),
    ]);
    const out: LeaguePlace[] = [];
    for (const league of mine) {
      const a = after.get(league.id);
      const b = earlier.get(league.id);
      if (!a || !b) continue;
      const competition = mainCompetition(a, userId);
      const p = place(
        rankOf(b[competition].ranking, userId),
        rankOf(a[competition].ranking, userId),
        a[competition].ranking.length,
      );
      if (p) out.push({ ...p, id: league.id, name: league.name });
    }
    return out.sort((x, y) => x.rank - y.rank);
  });
  const [general, leagues] = await Promise.all([generalPromise, leaguesPromise]);
  return { general, leagues };
}

export type Activity =
  | { kind: "exact"; at: string; username: string; text: string; leagueId: string }
  | { kind: "join"; at: string; username: string; text: string; leagueId: string };

const ACTIVITY_WINDOW_MS = 48 * 60 * 60 * 1000;

// Ce qui s'est passé chez les potes ces deux derniers jours : scores exacts
// trouvés et nouveaux venus dans les ligues du joueur.
export async function loadFriendsActivity(supabase: SupabaseClient, userId: string): Promise<Activity[]> {
  const since = new Date(Date.now() - ACTIVITY_WINDOW_MS).toISOString();
  const { data: memberships } = await supabase.from("league_members").select("league_id").eq("user_id", userId);
  const leagueIds = (memberships ?? []).map((m) => m.league_id as string);
  if (leagueIds.length === 0) return [];

  const [{ data: messages }, { data: joins }, { data: leagues }] = await Promise.all([
    supabase
      .from("league_messages")
      .select(`league_id, ${MESSAGE_COLUMNS}`)
      .in("league_id", leagueIds)
      .neq("user_id", userId)
      .like("body", `${EXACT_EVENT_PREFIX}%`)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("league_members")
      .select("league_id, user_id, joined_at")
      .in("league_id", leagueIds)
      .neq("user_id", userId)
      .gte("joined_at", since)
      .order("joined_at", { ascending: false })
      .limit(10),
    supabase.from("leagues").select("id, name").in("id", leagueIds),
  ]);
  const leagueName = new Map((leagues ?? []).map((l) => [l.id as string, l.name as string]));

  const out: Activity[] = [];
  const seenExact = new Set<string>();
  for (const row of (messages ?? []) as unknown as (Parameters<typeof toChatMessage>[0] & { league_id: string })[]) {
    const message = toChatMessage(row);
    const e = message.exact;
    if (!e) continue;
    // Le même score exact est annoncé dans chaque ligue du joueur : une fois.
    const key = `${message.userId}:${e.gameId}`;
    if (seenExact.has(key)) continue;
    seenExact.add(key);
    out.push({
      kind: "exact",
      at: message.createdAt,
      username: message.username,
      text: `a trouvé le score exact ${e.homeAbbrev} ${e.homeScore}-${e.awayScore} ${e.awayAbbrev} (+${e.points} pts)`,
      leagueId: row.league_id,
    });
  }
  const joinRows = (joins ?? []) as { league_id: string; user_id: string; joined_at: string }[];
  const { data: profiles } = joinRows.length
    ? await supabase.from("profiles").select("id, username").in("id", [...new Set(joinRows.map((r) => r.user_id))])
    : { data: [] };
  const username = new Map((profiles ?? []).map((p) => [p.id as string, p.username as string]));
  for (const row of joinRows) {
    out.push({
      kind: "join",
      at: row.joined_at,
      username: username.get(row.user_id) ?? "Un joueur",
      text: `a rejoint « ${leagueName.get(row.league_id) ?? "ta ligue"} »`,
      leagueId: row.league_id,
    });
  }
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 5);
}

// Soirées jouées d'affilée (jusqu'à la dernière) avec au moins un bon
// prono. Les soirs sans prono ne cassent pas la série ; une soirée jouée
// sans aucun bon prono, si. La soirée en cours ne compte que si elle a déjà
// un bon prono.
export function goodStreak(stats: Record<string, DayStat>, today: string): number {
  const days = Object.keys(stats)
    .filter((d) => d < today || (d === today && stats[d].good > 0))
    .filter((d) => stats[d].graded > 0)
    .sort()
    .reverse();
  let streak = 0;
  for (const d of days) {
    if (stats[d].good === 0) break;
    streak += 1;
  }
  return streak;
}

// Dernière soirée terminée (la veille du jour de match en cours).
export function lastNight(today: string): string {
  return addDays(today, -1);
}
