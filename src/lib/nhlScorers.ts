// Liste statique des favoris pour le pick "Meilleur buteur de la saison".
// À mettre à jour à la main chaque saison si besoin (trades, retraites, etc.),
// comme la liste des équipes dans nhlTeams.ts.
//
// Mise à jour juillet 2026 : liste élargie à 50 joueurs, probabilités
// recalibrées à partir des classements réels de la saison 2025-26 (buts
// marqués) et des principaux transferts de l'intersaison (ex. Marner →
// Vegas, Rantanen → Dallas, M. Tkachuk → Florida, Miller → NY Rangers).
//
// Les points attribués en cas de bonne réponse varient selon la probabilité
// estimée du joueur : plus il est outsider (probabilité faible), plus la
// récompense est élevée. Valeurs fixées manuellement par l'admin, sur le
// même principe que le barème utilisé pour les pronos de match (points ≈
// 1200 / probabilité, arrondis à la dizaine, plafonnés à 550).
export type TopScorerCandidate = {
  name: string;
  // Équipe du joueur au 23/12/2026 (API de la NHL) : logo et couleur de la
  // carte sur le Profil, rien d'autre n'en dépend.
  team: string;
  probability: number; // probabilité estimée en %, à titre indicatif
  points: number; // points attribués si ce joueur devient meilleur buteur
};

export const TOP_SCORER_CANDIDATES: TopScorerCandidate[] = [
  { name: "Nathan MacKinnon", team: "COL", probability: 12, points: 100 },
  { name: "Connor McDavid", team: "EDM", probability: 10, points: 120 },
  { name: "Nikita Kucherov", team: "TBL", probability: 8, points: 150 },
  { name: "Leon Draisaitl", team: "EDM", probability: 8, points: 150 },
  { name: "Auston Matthews", team: "TOR", probability: 7, points: 170 },
  { name: "Cole Caufield", team: "MTL", probability: 6, points: 200 },
  { name: "Kirill Kaprizov", team: "MIN", probability: 6, points: 200 },
  { name: "David Pastrnak", team: "BOS", probability: 5, points: 240 },
  { name: "Macklin Celebrini", team: "SJS", probability: 5, points: 240 },
  { name: "Mikko Rantanen", team: "DAL", probability: 4.5, points: 270 },
  { name: "William Nylander", team: "TOR", probability: 4, points: 300 },
  { name: "Artemi Panarin", team: "LAK", probability: 4, points: 300 },
  { name: "Matthew Tkachuk", team: "FLA", probability: 4, points: 300 },
  { name: "Mitch Marner", team: "VGK", probability: 3.5, points: 340 },
  { name: "Jason Robertson", team: "DAL", probability: 3.5, points: 340 },
  { name: "Steven Stamkos", team: "NSH", probability: 3, points: 400 },
  { name: "Matt Boldy", team: "MIN", probability: 3, points: 400 },
  { name: "Alex DeBrincat", team: "DET", probability: 2.5, points: 480 },
  { name: "Filip Forsberg", team: "NSH", probability: 2.5, points: 480 },
  { name: "Jack Hughes", team: "NJD", probability: 2.5, points: 480 },
  { name: "Elias Pettersson", team: "VAN", probability: 2, points: 550 },
  { name: "Sebastian Aho", team: "CAR", probability: 2, points: 550 },
  { name: "Brady Tkachuk", team: "FLA", probability: 2, points: 550 },
  { name: "Sidney Crosby", team: "PIT", probability: 2, points: 550 },
  { name: "Alex Ovechkin", team: "WSH", probability: 2, points: 550 },
  { name: "Jake Guentzel", team: "TBL", probability: 1.5, points: 550 },
  { name: "Brayden Point", team: "TBL", probability: 1.5, points: 550 },
  { name: "Jack Eichel", team: "VGK", probability: 1.5, points: 550 },
  { name: "Martin Necas", team: "COL", probability: 1.5, points: 550 },
  { name: "Dylan Larkin", team: "MTL", probability: 1.5, points: 550 },
  { name: "Tage Thompson", team: "BUF", probability: 1.5, points: 550 },
  { name: "Dylan Guenther", team: "UTA", probability: 1.5, points: 550 },
  { name: "Kyle Connor", team: "WPG", probability: 1.5, points: 550 },
  { name: "Wyatt Johnston", team: "DAL", probability: 1.5, points: 550 },
  { name: "Mark Scheifele", team: "WPG", probability: 1.2, points: 550 },
  { name: "Brandon Hagel", team: "TBL", probability: 1.2, points: 550 },
  { name: "Adrian Kempe", team: "LAK", probability: 1, points: 550 },
  { name: "Cutter Gauthier", team: "ANA", probability: 1, points: 550 },
  { name: "Pavel Dorofeyev", team: "NYR", probability: 1, points: 550 },
  { name: "Morgan Geekie", team: "BOS", probability: 1, points: 550 },
  { name: "Sam Reinhart", team: "FLA", probability: 1, points: 550 },
  { name: "Timo Meier", team: "NJD", probability: 0.8, points: 550 },
  { name: "Jesper Bratt", team: "NJD", probability: 0.8, points: 550 },
  { name: "Robert Thomas", team: "STL", probability: 0.8, points: 550 },
  { name: "Mathew Barzal", team: "NYI", probability: 0.8, points: 550 },
  { name: "Zach Hyman", team: "EDM", probability: 0.8, points: 550 },
  { name: "Nazem Kadri", team: "COL", probability: 0.6, points: 550 },
  { name: "Connor Bedard", team: "CHI", probability: 0.6, points: 550 },
  { name: "Clayton Keller", team: "UTA", probability: 0.6, points: 550 },
  { name: "Cale Makar", team: "COL", probability: 0.5, points: 550 },
];

export function getTopScorerPoints(playerName: string): number | undefined {
  return TOP_SCORER_CANDIDATES.find((c) => c.name === playerName)?.points;
}
