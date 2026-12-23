import type { SupabaseClient } from "@supabase/supabase-js";
import { TOP_SCORER_CANDIDATES } from "./nhlScorers";
import { STANLEY_CUP_CANDIDATES } from "./nhlStanleyCup";
import { getTeamName } from "./nhlTeams";
import { shortNhlName } from "./teamNames";

// Les deux paris de la saison : qui gagne la Coupe Stanley, qui finit meilleur
// buteur. Choisis avant le début de la saison, payés à la fin.

export type BetKind = "cup" | "scorer";

export type BetOption = {
  // Ce qui est enregistré : sigle de l'équipe ou nom complet du joueur.
  id: string;
  label: string;
  // Assez court pour une demi-largeur d'écran.
  short: string;
  team: string;
  // Chances estimées avant la saison, en %.
  probability?: number;
  points: number;
};

export type SeasonBet = {
  kind: BetKind;
  pick: BetOption | null;
  // open : on peut encore choisir ; locked : saison commencée ; resolved :
  // résultat connu.
  state: "open" | "locked" | "resolved";
  lockAt: string;
  // Une fois le résultat connu.
  earned: number;
  winner: string | null;
};

const lastName = (name: string) => name.split(" ").slice(1).join(" ");

export const BET_OPTIONS: Record<BetKind, BetOption[]> = {
  cup: STANLEY_CUP_CANDIDATES.map((c) => ({
    id: c.abbrev,
    label: getTeamName(c.abbrev),
    short: shortNhlName(getTeamName(c.abbrev)),
    team: c.abbrev,
    probability: c.probability,
    points: c.points,
  })),
  scorer: TOP_SCORER_CANDIDATES.map((c) => ({
    id: c.name,
    label: c.name,
    // Deux frères Tkachuk : l'initiale du prénom les distingue.
    short:
      TOP_SCORER_CANDIDATES.filter((o) => lastName(o.name) === lastName(c.name)).length > 1
        ? `${c.name[0]}. ${lastName(c.name)}`
        : lastName(c.name),
    team: c.team,
    probability: c.probability,
    points: c.points,
  })),
};

// Un pari retiré de la liste depuis garde son nom, sans ses points.
function optionOf(kind: BetKind, id: string | null | undefined): BetOption | null {
  if (!id) return null;
  return BET_OPTIONS[kind].find((o) => o.id === id) ?? { id, label: id, short: id, team: "", points: 0 };
}

// `userId` : le joueur dont on veut les paris. Ceux des autres ne sont
// lisibles qu'une fois le résultat connu (règle de la base). Un pari pas
// encore ouvert pour la saison n'est pas rendu.
export async function loadSeasonBets(supabase: SupabaseClient, userId: string, now: Date): Promise<SeasonBet[]> {
  const [{ data: cup }, { data: cupPick }, { data: scorer }, { data: scorerPick }] = await Promise.all([
    supabase.from("stanley_cup_season").select("lock_at, winner_team").eq("id", 1).maybeSingle(),
    supabase.from("stanley_cup_picks").select("team_abbrev, points").eq("user_id", userId).maybeSingle(),
    supabase.from("top_scorer_season").select("lock_at, winner_player").eq("id", 1).maybeSingle(),
    supabase.from("top_scorer_picks").select("player_name, points").eq("user_id", userId).maybeSingle(),
  ]);
  const bet = (
    kind: BetKind,
    season: { lock_at: string } | null,
    winner: string | null | undefined,
    pick: string | null | undefined,
    points: number | null | undefined,
  ): SeasonBet[] =>
    season
      ? [
          {
            kind,
            pick: optionOf(kind, pick),
            state: winner ? "resolved" : new Date(season.lock_at) <= now ? "locked" : "open",
            lockAt: season.lock_at,
            earned: Number(points ?? 0),
            winner: optionOf(kind, winner)?.short ?? null,
          },
        ]
      : [];
  return [
    ...bet("cup", cup, cup?.winner_team, cupPick?.team_abbrev, cupPick?.points),
    ...bet("scorer", scorer, scorer?.winner_player, scorerPick?.player_name, scorerPick?.points),
  ];
}
