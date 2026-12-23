import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionChoice } from "./competitionChoice";
import { loadLeaguesPoints, loadSeasonPoints } from "./ranking";
import { leaguesWithMembers } from "./myLeagues";
import { placePlayers, type PlayerPoints } from "./playerPoints";
import { parisLastNightStart } from "./rankingWeek";
import { eveningTitle } from "./matchView";
import { EXACT_EVENT_PREFIX, toChatMessage, MESSAGE_COLUMNS } from "./leagueChat";
import type { DayStat } from "./matchDayTypes";

// Données du bas de l'accueil : ma place (classement général et ligues, avec
// le mouvement depuis la nuit dernière), ma dernière soirée, l'activité des
// potes.

// rank null : personne n'a de place tant qu'il n'y a pas de points.
// change > 0 : places gagnées depuis la nuit dernière.
export type Place = { rank: number | null; total: number; change: number };
export type LeaguePlace = Place & { id: string; name: string };

// Mes places dans le championnat choisi, comptées comme à l'écran Classement
// et dans les ligues : parmi tous les joueurs, et dans la ligue où je suis le
// mieux placé.
export async function loadPlaces(
  supabase: SupabaseClient,
  userId: string,
  choice: CompetitionChoice,
): Promise<{ general: Place; league: LeaguePlace | null }> {
  const nightStart = parisLastNightStart();
  const place = (now: PlayerPoints[], before: PlayerPoints[]): Place => {
    const rankIn = (players: PlayerPoints[]) => {
      const mine = placePlayers(players, "total", choice).find((p) => p.player.id === userId);
      return mine && mine.points > 0 ? mine.rank : null;
    };
    const [rank, old] = [rankIn(now), rankIn(before)];
    return { rank, total: now.length, change: rank && old ? old - rank : 0 };
  };

  const generalPromise = Promise.all([loadSeasonPoints(supabase), loadSeasonPoints(supabase, nightStart)]);
  const leaguesPromise = leaguesWithMembers(supabase, userId).then(async (leagues) => {
    const [now, before] = await Promise.all([
      loadLeaguesPoints(supabase, leagues),
      loadLeaguesPoints(supabase, leagues, nightStart),
    ]);
    return leagues.map(({ id, name }, i) => ({ id, name, ...place(now[i], before[i]) }));
  });
  const [general, leagues] = await Promise.all([generalPromise, leaguesPromise]);
  // À place égale, la ligue la plus nombreuse.
  const best = leagues.sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || b.total - a.total);
  return { general: place(...general), league: best.find((l) => l.total > 1) ?? best[0] ?? null };
}

export type Activity = {
  kind: "exact" | "join";
  at: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  favorite: string | null;
  // « Score exact MTL 4-2 CBJ », « A rejoint Les Givrés ».
  text: string;
  points: number | null;
  leagueId: string;
};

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

  const out: Omit<Activity, "avatarUrl" | "favorite">[] = [];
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
      userId: message.userId,
      username: message.username,
      text: `Score exact, ${e.homeAbbrev} ${e.homeScore}-${e.awayScore} ${e.awayAbbrev}`,
      points: e.points,
      leagueId: row.league_id,
    });
  }
  for (const row of (joins ?? []) as { league_id: string; user_id: string; joined_at: string }[]) {
    out.push({
      kind: "join",
      at: row.joined_at,
      userId: row.user_id,
      username: "Un joueur",
      text: `A rejoint ${leagueName.get(row.league_id) ?? "ta ligue"}`,
      points: null,
      leagueId: row.league_id,
    });
  }
  const latest = out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 5);
  if (latest.length === 0) return [];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, favorite_team")
    .in("id", [...new Set(latest.map((a) => a.userId))]);
  const profileOf = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  return latest.map((a) => {
    const profile = profileOf.get(a.userId);
    return {
      ...a,
      username: (profile?.username as string | undefined) ?? a.username,
      avatarUrl: (profile?.avatar_url as string | null | undefined) ?? null,
      favorite: (profile?.favorite_team as string | null | undefined) ?? null,
    };
  });
}

// Ma dernière soirée jouée et notée, pour le chiffre « Hier soir ».
export function lastEvening(stats: Record<string, DayStat>, today: string, now: Date) {
  const day = Object.keys(stats)
    .filter((d) => d < today && stats[d].graded > 0)
    .sort()
    .at(-1);
  if (!day) return null;
  const { points, good, graded } = stats[day];
  return { label: eveningTitle(day, now), day, points, good, graded };
}
