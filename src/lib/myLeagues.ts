import type { SupabaseClient } from "@supabase/supabase-js";
import { loadLeaguesPoints } from "./ranking";
import type { PlayerPoints } from "./playerPoints";
import { lastMessagesByLeague, type ChatMessage } from "./leagueChat";

// Les ligues d'un joueur, avec de quoi en dessiner l'affiche : tous ses
// membres et leurs points, et le dernier message des autres dans le chat
// (pages Ligues et Chat).
export type MyLeague = {
  id: string;
  name: string;
  // Jour de création : les points se comptent à partir de là.
  createdAt: string;
  players: PlayerPoints[];
  lastMessage: ChatMessage | null;
};

// Les ligues d'un joueur et leurs membres, la plus récente d'abord : celle
// qu'on vient de créer est en haut.
export async function leaguesWithMembers(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ id: string; name: string; createdAt: string; memberIds: string[] }[]> {
  const { data } = await supabase
    .from("league_members")
    .select("leagues(id, name, created_at, league_members(user_id))")
    .eq("user_id", userId);
  type League = { id: string; name: string; created_at: string; league_members: { user_id: string }[] };
  return (data ?? [])
    .map((row) => row.leagues as unknown as League | null)
    .filter((l): l is League => !!l)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .map((l) => ({
      id: l.id,
      name: l.name,
      createdAt: l.created_at,
      memberIds: l.league_members.map((m) => m.user_id),
    }));
}

export async function getMyLeagues(supabase: SupabaseClient, userId: string): Promise<MyLeague[]> {
  const leagues = await leaguesWithMembers(supabase, userId);
  if (leagues.length === 0) return [];
  const [players, lastMessages] = await Promise.all([
    // Ligue par ligue : chacune ne compte que les matchs joués depuis sa
    // création.
    loadLeaguesPoints(supabase, leagues),
    lastMessagesByLeague(
      supabase,
      leagues.map((l) => l.id),
      userId,
    ),
  ]);
  return leagues.map(({ id, name, createdAt }, i) => ({
    id,
    name,
    createdAt,
    players: players[i],
    lastMessage: lastMessages.get(id) ?? null,
  }));
}

const dayFormat = (month: "long" | "short") =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month, timeZone: "Europe/Paris" });
const DAY = { long: dayFormat("long"), short: dayFormat("short") };

// « depuis le 14 octobre » (ou « 14 oct. »), « depuis aujourd'hui » pour une
// ligue toute neuve.
export function sinceLabel(createdAt: string, month: "long" | "short" = "long"): string {
  const day = DAY[month].format(new Date(createdAt));
  if (day === DAY[month].format(new Date())) return "depuis aujourd’hui";
  return `depuis le ${day.replace(/^1 /, "1er ")}`;
}
