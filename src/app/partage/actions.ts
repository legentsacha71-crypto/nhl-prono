"use server";

import { headers } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { matchDayKey } from "@/lib/gameDates";
import { signShare, type ShareRow } from "@/lib/shareToken";

// Lien de partage en image des pronos du joueur (un match, ou toute une
// journée d'une compétition). Les scores et les points viennent de ses vrais
// pronostics ; les équipes, des cartes de match.
const MAX_ROWS = 12;

export async function createShareLink(input: {
  kind: "prono" | "day";
  league: "nhl" | "magnus";
  games: { id: number; home: string; away: string }[];
}): Promise<{ url?: string; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Connecte-toi pour partager." };

  const games = input.games.slice(0, input.kind === "prono" ? 1 : MAX_ROWS);
  const [{ data: profile }, { data: predictions }] = await Promise.all([
    supabase.from("profiles").select("username").eq("id", user.id).single(),
    supabase
      .from("predictions")
      .select("game_id, home_score, away_score, points, is_exact_score, game_start_time")
      .eq("user_id", user.id)
      .in("game_id", games.map((g) => g.id)),
  ]);
  const byGame = new Map((predictions ?? []).map((p) => [p.game_id as number, p]));
  const rows: ShareRow[] = [];
  let first: string | null = null;
  for (const game of games) {
    const p = byGame.get(game.id);
    if (!p) continue;
    first ??= (p.game_start_time as string | null) ?? null;
    rows.push({
      h: String(game.home).slice(0, 5),
      a: String(game.away).slice(0, 5),
      hs: p.home_score as number,
      as: p.away_score as number,
      p: (p.points as number | null) ?? null,
      x: p.is_exact_score ? 1 : 0,
    });
  }
  if (rows.length === 0) return { error: "Pas de prono à partager." };

  const token = signShare({
    v: 1,
    n: (profile?.username as string | undefined) ?? "Un joueur",
    k: input.kind,
    l: input.league,
    d: first ? matchDayKey(first) : matchDayKey(new Date().toISOString()),
    ...(input.kind === "prono" && first ? { t: first } : {}),
    r: rows,
  });
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "nhl-prono-drjd.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? "https";
  return { url: `${proto}://${host}/partage/${token}` };
}
