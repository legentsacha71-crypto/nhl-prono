// Dates et états des matchs, à l'heure de Paris : partagés par la page
// Matchs (src/app/matches/page.tsx, bandeau des jours) et les jours de match
// de la saison (/api/game-days).

// Forme commune à NhlGame (src/lib/nhl.ts) et MagnusGame (src/lib/magnus.ts)
// — les deux types sont structurellement identiques par conception, donc les
// fonctions de regroupement ci-dessous s'appliquent aux deux compétitions
// sans dupliquer cette logique par ligue.
export type Game = {
  id: number;
  startTimeUTC: string;
  gameState: string;
  awayTeam: { abbrev: string; name: string; score?: number };
  homeTeam: { abbrev: string; name: string; score?: number };
  // Présent uniquement côté Magnus : vrai quand la rencontre vient du
  // calendrier statique de secours plutôt que d'être confirmée par l'API de
  // la ligue (voir src/lib/magnus.ts). La date/heure est alors une
  // estimation.
  isProvisional?: boolean;
  // Côté Magnus : match en cours sans score en direct (voir magnus.ts).
  scoreUnavailable?: boolean;
  // Côté NHL : match terminé en prolongation ou aux tirs au but (le score
  // final compte alors le but décisif, pas le temps réglementaire).
  endedIn?: "OT" | "SO";
};

// Construire un Intl.DateTimeFormat coûte bien plus cher que de s'en servir :
// toLocaleTimeString() en recrée un à chaque appel, soit plus de 1 600 par
// visite de la page (un par match du calendrier). On les crée une seule fois.
const DAY_LABEL_FORMAT = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  timeZone: "Europe/Paris",
});
const TIME_FORMAT = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});
const MONTH_LABEL_FORMAT = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});
// Date AAAA-MM-JJ à Paris, pour regrouper par jour et par mois. Le serveur
// tourne en UTC : sans ça, un match NHL à 1h30 heure de Paris (23h30 UTC la
// veille) atterrissait dans la journée précédente.
const PARIS_DATE_KEY_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
});

export function parisDateKey(iso: string) {
  return PARIS_DATE_KEY_FORMAT.format(new Date(iso));
}

export function formatDayLabel(iso: string) {
  return DAY_LABEL_FORMAT.format(new Date(iso));
}

export function formatTime(iso: string) {
  return TIME_FORMAT.format(new Date(iso));
}

export function formatMonthLabel(iso: string) {
  const label = MONTH_LABEL_FORMAT.format(new Date(iso));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// "CRIT" (NHL uniquement) = fin de match serrée, toujours en cours. Magnus
// ne connaît que "LIVE". Voir toGameState dans magnus.ts et le filtre de
// getUpcomingGames dans nhl.ts / magnus.ts pour la même logique côté données.
export function isLive(game: Game): boolean {
  return game.gameState === "LIVE" || game.gameState === "CRIT";
}

export function isFinished(game: Game): boolean {
  return game.gameState === "OFF" || game.gameState === "FINAL";
}

// Jour de match (AAAA-MM-JJ) : la date à Paris, sauf pour les matchs qui
// commencent avant 8 h, rangés avec la soirée de la veille. Les matchs NHL
// de 1 h du matin font ainsi partie du même jour que les matchs Magnus de
// 20 h, comme on les vit (bandeau des jours de la page Matchs).
const MATCH_DAY_SHIFT_MS = 8 * 60 * 60 * 1000;

export function matchDayKey(iso: string): string {
  return PARIS_DATE_KEY_FORMAT.format(new Date(new Date(iso).getTime() - MATCH_DAY_SHIFT_MS));
}

// Jour AAAA-MM-JJ décalé de `days` jours.
export function addDays(dayKey: string, days: number): string {
  const date = new Date(`${dayKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isDayKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

// "Ce soir · 20:30", "Cette nuit · 01:00", "Demain · 19:00", "ven. 17 oct. · 01:00".
export function kickoffLabel(iso: string, now: Date = new Date()): string {
  const time = formatTime(iso);
  const days = Math.round(
    (Date.parse(parisDateKey(iso)) - Date.parse(parisDateKey(now.toISOString()))) / 86400000,
  );
  const hour = Number(time.slice(0, 2));
  if (days === 0 && hour < 6) return `Cette nuit · ${time}`;
  if (days === 0) return `${hour >= 17 ? "Ce soir" : "Aujourd'hui"} · ${time}`;
  if (days === 1 && hour < 12) return `Cette nuit · ${time}`;
  if (days === 1) return `Demain · ${time}`;
  return `${formatDayLabel(iso)} · ${time}`;
}
