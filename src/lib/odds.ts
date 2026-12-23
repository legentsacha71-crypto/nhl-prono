import { calculatePointsBreakdown, outcomeProbabilities, scoreProbabilityGrid } from "./scoring";
import type { Stakes } from "./matchDayTypes";

// Ce qu'un prono peut rapporter, calculé sur le téléphone dès que le score
// est choisi. Mêmes formules que la notation (scoring.ts) : le serveur envoie
// seulement les buts attendus de chaque équipe, le reste s'en déduit.

// Buts attendus de l'équipe à domicile et de l'équipe à l'extérieur.
export type Odds = { home: number; away: number };
export type Outcome = "home" | "draw" | "away";

export type OddsTable = {
  // Chances de chaque issue après 60 minutes, entre 0 et 1.
  chances: Record<Outcome, number>;
  // Points de base de chaque issue.
  points: Record<Outcome, number>;
  // Score le plus probable de chaque issue : proposé quand on touche une équipe.
  usual: Record<Outcome, readonly [number, number]>;
  grid: number[][];
};

export function outcomeOf(home: number, away: number): Outcome {
  return home > away ? "home" : home < away ? "away" : "draw";
}

// Sans statistiques (club inconnu), on peut toujours parier : scores courants
// au hockey, mais pas de points annoncés.
export const USUAL_SCORES: Record<Outcome, readonly [number, number]> = {
  home: [3, 2],
  draw: [2, 2],
  away: [2, 3],
};

const tables = new Map<string, OddsTable>();

export function oddsTable(odds: Odds | undefined): OddsTable | null {
  if (!odds) return null;
  const key = `${odds.home}|${odds.away}`;
  const known = tables.get(key);
  if (known) return known;

  const grid = scoreProbabilityGrid(odds.home, odds.away);
  const { homeWin, awayWin, draw } = outcomeProbabilities(grid);
  const usual: Record<Outcome, readonly [number, number]> = { ...USUAL_SCORES };
  const best: Record<Outcome, number> = { home: -1, draw: -1, away: -1 };
  grid.forEach((row, h) =>
    row.forEach((p, a) => {
      const o = outcomeOf(h, a);
      if (p > best[o]) {
        best[o] = p;
        usual[o] = [h, a];
      }
    }),
  );
  const base = (h: number, a: number) =>
    calculatePointsBreakdown({ predictedHome: h, predictedAway: a, actualHome: h, actualAway: a, grid }).basePoints;
  const table: OddsTable = {
    chances: { home: homeWin, draw, away: awayWin },
    points: { home: base(1, 0), draw: base(0, 0), away: base(0, 1) },
    usual,
    grid,
  };
  tables.set(key, table);
  return table;
}

// Points en jeu pour un score : le bon vainqueur, et le bonus si c'est le
// score exact (avant le boost x2).
export function stakesFor(table: OddsTable | null, home: number, away: number): Stakes | null {
  if (!table) return null;
  return calculatePointsBreakdown({
    predictedHome: home,
    predictedAway: away,
    actualHome: home,
    actualAway: away,
    grid: table.grid,
  });
}
