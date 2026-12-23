import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import type { ActivityEntry, Evening, OngoingPick } from "@/components/notifications/Feed";
import NotificationsScreen, { type FriendRequest } from "@/components/notifications/NotificationsScreen";
import { isMagnusGameId } from "@/lib/competition";
import { isLive, type Game } from "@/lib/gameDates";
import { getGameResult } from "@/lib/gameResults";
import { getUpcomingGames as getMagnusUpcomingGames } from "@/lib/magnus";
import { loadDayStats } from "@/lib/matchDay";
import { eveningTitle } from "@/lib/matchView";
import { getUpcomingGames as getNhlUpcomingGames } from "@/lib/nhl";
import { matchupKey, pointsNotificationKey, toActivityItem, type ActivityItem } from "@/lib/notificationFeed";
import { loadPlayedPicks, type PlayedPick } from "@/lib/playedPicks";
import { getUnreadCount } from "@/lib/unreadCount";

// Résultats affichés (un score à lire par match, gardé en cache une fois le
// match noté).
const RESULT_ROWS = 15;
const ACTIVITY_ROWS = 15;
// Pronos terminés mais pas encore notés : leur score est relu en direct.
const AWAITING_LOOKUPS = 6;
// Au-delà d'une journée sans note, le match a sans doute été reporté.
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

type PendingRow = { game_id: number; home_score: number; away_score: number };
type PlayerRow = { id: string; username: string; avatar_url: string | null; favorite_team: string | null };

const leagueOf = (gameId: number) => (isMagnusGameId(gameId) ? ("magnus" as const) : ("nhl" as const));

export default async function NotificationsPage() {
  void getUnreadCount();
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!user) redirect("/login");
  const now = new Date();

  const [{ data: notifications }, { data: requestRows }, { data: pendingRows }, picks, stats, nhlGames, magnusGames] =
    await Promise.all([
      supabase
        .from("notifications")
        .select("id, message, created_at, read_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),
      // Demandes d'ami en attente : à accepter ou refuser ici aussi.
      supabase
        .from("friendships")
        .select("id, requester:profiles!friendships_requester_id_fkey(id, username, avatar_url, favorite_team)")
        .eq("addressee_id", user.id)
        .eq("status", "pending"),
      // Pronos pas encore notés dont le match a commencé.
      supabase
        .from("predictions")
        .select("game_id, home_score, away_score")
        .eq("user_id", user.id)
        .is("points", null)
        .lte("game_start_time", now.toISOString())
        .gte("game_start_time", new Date(now.getTime() - STALE_AFTER_MS).toISOString())
        .order("game_start_time", { ascending: true }),
      loadPlayedPicks(supabase, user.id, RESULT_ROWS),
      loadDayStats(supabase, user.id),
      getNhlUpcomingGames().catch((): Game[] => []),
      getMagnusUpcomingGames().catch((): Game[] => []),
    ]);

  await supabase
    .from("notifications")
    .update({ read_at: now.toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);

  // Les notifications de points sont remplacées par les lignes de résultat :
  // on ne s'en sert que pour marquer les résultats pas encore vus.
  const fresh = new Set<string>();
  const others: ActivityItem[] = [];
  for (const n of notifications ?? []) {
    const key = pointsNotificationKey(n.message);
    if (key === null) others.push(toActivityItem(n));
    else if (!n.read_at) fresh.add(key);
  }

  const requests = ((requestRows ?? []) as unknown as { id: string; requester: PlayerRow | null }[]).flatMap(
    ({ id, requester: r }): FriendRequest[] =>
      r ? [{ id, player: { id: r.id, name: r.username, avatarUrl: r.avatar_url, favorite: r.favorite_team } }] : [],
  );
  // Une demande encore en attente a déjà ses boutons.
  const asking = new Set(requests.map((r) => r.player.name));
  const activity = others
    .filter((a) => !(a.kind === "friend-request" && a.name && asking.has(a.name)))
    .slice(0, ACTIVITY_ROWS);

  const [ongoing, entries] = await Promise.all([
    loadOngoing((pendingRows ?? []) as PendingRow[], [...nhlGames, ...magnusGames]),
    withPlayers(supabase, activity),
  ]);

  return (
    <NotificationsScreen
      unread={(notifications ?? []).filter((n) => !n.read_at).length}
      requests={requests}
      ongoing={ongoing}
      evenings={byEvening(picks, stats, fresh, now)}
      activity={entries}
      now={now}
    />
  );
}

// Mes derniers résultats, soir par soir. Le bilan d'un soir compte tous ses
// matchs, même ceux qui ne sont pas affichés.
function byEvening(
  picks: PlayedPick[],
  stats: Awaited<ReturnType<typeof loadDayStats>>,
  fresh: Set<string>,
  now: Date,
): Evening[] {
  const evenings = new Map<string, Evening>();
  for (const pick of picks) {
    const stat = pick.day ? stats[pick.day] : undefined;
    if (!pick.day || !stat) continue;
    const evening = evenings.get(pick.day) ?? {
      day: pick.day,
      title: eveningTitle(pick.day, now),
      points: stat.points,
      good: stat.good,
      graded: stat.graded,
      picks: [],
    };
    evening.picks.push({ ...pick, isNew: fresh.has(matchupKey(pick.home, pick.away)) });
    evenings.set(pick.day, evening);
  }
  return [...evenings.values()];
}

// Mes matchs en cours, ou terminés en attente de points.
async function loadOngoing(rows: PendingRow[], games: Game[]): Promise<OngoingPick[]> {
  const byId = new Map(games.map((game) => [game.id, game]));
  // Plus dans le calendrier : terminé, ou pas encore marqué comme commencé.
  const lookUp = new Set(
    rows
      .filter((row) => !byId.has(row.game_id))
      .slice(-AWAITING_LOOKUPS)
      .map((row) => row.game_id),
  );
  const picks = await Promise.all(
    rows.map(async (row): Promise<OngoingPick | null> => {
      const base = {
        gameId: row.game_id,
        league: leagueOf(row.game_id),
        pick: [row.home_score, row.away_score] as const,
      };
      const game = byId.get(row.game_id);
      if (game) {
        // Coup d'envoi un peu retardé : pas encore en direct.
        if (!isLive(game)) return null;
        const { score: home } = game.homeTeam;
        const { score: away } = game.awayTeam;
        const known = !game.scoreUnavailable && home !== undefined && away !== undefined;
        return {
          ...base,
          home: game.homeTeam.abbrev,
          away: game.awayTeam.abbrev,
          score: known ? [home, away] : null,
          finished: false,
        };
      }
      if (!lookUp.has(row.game_id)) return null;
      const result = await getGameResult(row.game_id).catch(() => null);
      if (!result?.homeAbbrev || !result.awayAbbrev) return null;
      return {
        ...base,
        home: result.homeAbbrev,
        away: result.awayAbbrev,
        score: result.isFinal ? [result.regulationHomeScore, result.regulationAwayScore] : null,
        finished: result.isFinal,
      };
    }),
  );
  return picks.filter((p) => p !== null);
}

// Le message ne contient que le pseudo : on retrouve le joueur, pour son
// palet et sa page. Introuvable s'il a changé de pseudo depuis.
async function withPlayers(supabase: SupabaseClient, items: ActivityItem[]): Promise<ActivityEntry[]> {
  const names = [...new Set(items.flatMap((item) => item.name ?? []))];
  const { data } = names.length
    ? await supabase.from("profiles").select("id, username, avatar_url, favorite_team").in("username", names)
    : { data: [] };
  const byName = new Map(((data ?? []) as PlayerRow[]).map((p) => [p.username, p]));
  return items.map((item) => {
    const p = item.name ? byName.get(item.name) : undefined;
    return { ...item, player: p ? { id: p.id, avatarUrl: p.avatar_url, favorite: p.favorite_team } : null };
  });
}
