import type { CompetitionChoice } from "./competitionChoice";

// Points d'un joueur, NHL et Ligue Magnus à part : chaque écran (Classement,
// ligue, amis, face-à-face) additionne ce qu'il faut selon le championnat
// choisi, sans repasser par le serveur.
export type PlayerPoints = {
  id: string;
  name: string;
  avatarUrl: string | null;
  // Équipe préférée, qui donne la couleur de son palet.
  favorite: string | null;
  // Depuis le début de la saison, ou depuis la création de la ligue.
  nhl: number;
  magnus: number;
  weekNhl: number;
  weekMagnus: number;
};

export type Period = "total" | "week";

export function pointsOf(p: PlayerPoints, period: Period, choice: CompetitionChoice): number {
  const nhl = period === "week" ? p.weekNhl : p.nhl;
  const magnus = period === "week" ? p.weekMagnus : p.magnus;
  return choice === "nhl" ? nhl : choice === "magnus" ? magnus : nhl + magnus;
}

export type Placed = { player: PlayerPoints; points: number; rank: number };

// Du premier au dernier. Les ex æquo partagent la même place ; entre eux,
// celui qui a le plus de points sur la période longue passe devant.
export function placePlayers(players: PlayerPoints[], period: Period, choice: CompetitionChoice): Placed[] {
  const sorted = players
    .map((player) => ({ player, points: pointsOf(player, period, choice), total: player.nhl + player.magnus }))
    .sort((a, b) => b.points - a.points || b.total - a.total || a.player.name.localeCompare(b.player.name, "fr"));
  let rank = 0;
  return sorted.map(({ player, points }, i) => {
    if (i === 0 || points !== sorted[i - 1].points) rank = i + 1;
    return { player, points, rank };
  });
}

export function ordinal(rank: number): string {
  return rank === 1 ? "1er" : `${rank}e`;
}
