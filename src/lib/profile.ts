import type { SupabaseClient } from "@supabase/supabase-js";
import { isMagnusGameId } from "./competition";
import { addDays, matchDayKey } from "./gameDates";

// Le bilan d'un joueur pour sa page Profil : ses chiffres par championnat et
// ses points nuit par nuit.

// played : pronos notés ; upcoming : matchs pas encore commencés.
export type Tally = { played: number; good: number; exact: number; upcoming: number };
// points : null si aucun prono n'a été noté cette nuit-là.
export type Night = { day: string; points: number | null; exact: number };

type Row = {
  game_id: number;
  points: number | null;
  is_exact_score: boolean | null;
  game_start_time: string | null;
};

// La base ne rend jamais plus de 1000 lignes à la fois : un joueur fidèle en
// a davantage en fin de saison.
const PAGE = 1000;

async function allPicks(supabase: SupabaseClient, userId: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data } = await supabase
      .from("predictions")
      .select("game_id, points, is_exact_score, game_start_time")
      .eq("user_id", userId)
      .order("game_start_time", { ascending: false, nullsFirst: false })
      .order("game_id")
      .range(rows.length, rows.length + PAGE - 1);
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < PAGE) return rows;
  }
}

function tally(rows: Row[], now: Date): Tally {
  const graded = rows.filter((r) => r.points !== null);
  return {
    played: graded.length,
    good: graded.filter((r) => Number(r.points) > 0).length,
    exact: graded.filter((r) => r.is_exact_score).length,
    upcoming: rows.filter(
      (r) => r.points === null && r.game_start_time !== null && Date.parse(r.game_start_time) > now.getTime(),
    ).length,
  };
}

const NIGHTS = 30;

export type MyRecord = {
  nhl: Tally;
  magnus: Tally;
  all: Tally;
  // Les 30 dernières nuits, de la plus ancienne à la plus récente ; vide si
  // aucun prono n'y a été noté.
  nights: Night[];
};

export async function loadMyRecord(supabase: SupabaseClient, userId: string, now: Date): Promise<MyRecord> {
  const rows = await allPicks(supabase, userId);
  const byDay = new Map<string, Night>();
  for (const row of rows) {
    if (row.points === null || !row.game_start_time) continue;
    const day = matchDayKey(row.game_start_time);
    const night = byDay.get(day) ?? { day, points: 0, exact: 0 };
    byDay.set(day, {
      day,
      points: (night.points ?? 0) + Number(row.points),
      exact: night.exact + (row.is_exact_score ? 1 : 0),
    });
  }
  // La nuit en cours compte dès qu'un de ses matchs est noté.
  const today = matchDayKey(now.toISOString());
  const last = byDay.has(today) ? today : addDays(today, -1);
  const nights = Array.from({ length: NIGHTS }, (_, i) => {
    const day = addDays(last, i - NIGHTS + 1);
    return byDay.get(day) ?? { day, points: null, exact: 0 };
  });
  return {
    nhl: tally(
      rows.filter((r) => !isMagnusGameId(r.game_id)),
      now,
    ),
    magnus: tally(
      rows.filter((r) => isMagnusGameId(r.game_id)),
      now,
    ),
    all: tally(rows, now),
    nights: nights.some((n) => n.points !== null) ? nights : [],
  };
}
