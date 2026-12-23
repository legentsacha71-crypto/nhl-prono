import type { Game } from "./gameDates";

// Données d'un jour de match de la page Matchs, pour une compétition :
// rendues par le serveur pour le premier jour affiché, puis demandées à
// /api/match-day quand on change de jour (voir MatchDayProvider).

export type League = "nhl" | "magnus";

export type CardPrediction = {
  away_score: number;
  home_score: number;
  boosted: boolean;
  points: number | null;
  is_exact_score: boolean | null;
};

export type WinPoints = {
  homeWinProbability: number;
  awayWinProbability: number;
  drawProbability: number;
  homePoints: number;
  awayPoints: number;
  drawPoints: number;
};

// Points en jeu pour le pronostic du joueur : bon vainqueur, et bonus du
// score exact (avant le boost x2).
export type Stakes = { basePoints: number; bonus: number };

// Prono d'un pote (ami ou membre d'une ligue du joueur), visible seulement
// une fois le match commencé : impossible de s'en inspirer.
export type FriendPick = {
  userId: string;
  username: string;
  home: number;
  away: number;
  points: number | null;
  exact: boolean;
};

export type LeagueDay = {
  games: Game[];
  predictions: Record<number, CardPrediction>;
  winPoints: Record<number, WinPoints>;
  stakes: Record<number, Stakes>;
  // Matchs commencés : les pronos des potes ; à venir : combien en ont fait.
  friends: Record<number, FriendPick[]>;
  friendCounts: Record<number, number>;
  // Prochain jour avec des matchs, pour un jour sans match.
  nextDay: string | null;
  emptyMessage: string;
};

export type MatchDay = { day: string; nhl: LeagueDay; magnus: LeagueDay };

// Bilan d'un jour (bandeau des jours, accueil) : pronos, pronos notés, bons
// pronos (des points), points et scores exacts.
export type DayStat = { count: number; graded: number; good: number; points: number; exact: number };

const DAY_TITLE = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

// « samedi 24 octobre ».
export function dayTitle(dayKey: string): string {
  return DAY_TITLE.format(new Date(`${dayKey}T12:00:00Z`));
}
