// Points avec un espace entre les milliers (12 695), comme on écrit les
// nombres en français.
export function formatPoints(points: number): string {
  return points.toLocaleString("fr-FR");
}
