import type { SupabaseClient } from "@supabase/supabase-js";

// Liens d'amitié entre deux joueurs (table friendships).

// friend : amis ; sent : je lui ai fait une demande ; received : il m'en a
// fait une.
export type FriendRelation = "friend" | "sent" | "received";
export type Friendship = { id: string; relation: FriendRelation };

const PLAYER_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Un id venu d'une adresse ou d'un formulaire, avant de le mettre dans un
// filtre de requête.
export function isPlayerId(value: string): boolean {
  return PLAYER_ID.test(value);
}

type Row = { id: string; status: string; requester_id: string; addressee_id: string };

const COLUMNS = "id, status, requester_id, addressee_id";

function relationOf(row: Row, me: string): FriendRelation {
  return row.status === "accepted" ? "friend" : row.requester_id === me ? "sent" : "received";
}

export async function loadFriendship(supabase: SupabaseClient, me: string, them: string): Promise<Friendship | null> {
  const { data } = await supabase
    .from("friendships")
    .select(COLUMNS)
    .or(`and(requester_id.eq.${me},addressee_id.eq.${them}),and(requester_id.eq.${them},addressee_id.eq.${me})`)
    .limit(1);
  const row = (data ?? [])[0] as Row | undefined;
  return row ? { id: row.id, relation: relationOf(row, me) } : null;
}

// Tous mes liens, par joueur.
export async function loadFriendships(supabase: SupabaseClient, me: string): Promise<Record<string, Friendship>> {
  const { data } = await supabase
    .from("friendships")
    .select(COLUMNS)
    .or(`requester_id.eq.${me},addressee_id.eq.${me}`);
  return Object.fromEntries(
    ((data ?? []) as Row[]).map((row) => [
      row.requester_id === me ? row.addressee_id : row.requester_id,
      { id: row.id, relation: relationOf(row, me) },
    ]),
  );
}
