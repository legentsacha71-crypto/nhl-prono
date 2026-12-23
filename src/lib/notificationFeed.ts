import { formatDayLabel, parisDateKey } from "./gameDates";

// La page Notifications (src/app/notifications/page.tsx) : ce que disent les
// messages enregistrés en base, et les nuits de hockey.

export type ActivityKind = "friend-request" | "friend-accepted" | "league-join" | "overtaken" | "other";

export type ActivityItem = {
  id: string;
  kind: ActivityKind;
  // Pseudo du joueur en tête de message ; null si inconnu.
  name: string | null;
  text: string;
  createdAt: string;
  unread: boolean;
};

// Une "nuit" de hockey va de midi à midi, heure de Paris : un match de
// Ligue Magnus à 20 h et un match NHL à 1 h du matin appartiennent à la
// même soirée.
const NIGHT_OFFSET_MS = 12 * 60 * 60 * 1000;

function shiftToNight(iso: string): string {
  return new Date(new Date(iso).getTime() - NIGHT_OFFSET_MS).toISOString();
}

export function nightKey(iso: string | null): string {
  return iso ? parisDateKey(shiftToNight(iso)) : "unknown";
}

// Message créé par /api/grade-games : "MTL – TOR : tu as gagné 45 points…".
// Ces notifications sont remplacées par les lignes de résultat ; on ne s'en
// sert plus que pour savoir quels résultats sont nouveaux.
const POINTS_MESSAGE = /^(\S+) – (\S+) : tu as gagné /;

export function pointsNotificationKey(message: string): string | null {
  const match = POINTS_MESSAGE.exec(message);
  return match ? `${match[1]}-${match[2]}` : null;
}

export function matchupKey(homeAbbrev: string, awayAbbrev: string): string {
  return `${homeAbbrev}-${awayAbbrev}`;
}

// Messages créés par src/app/profil/actions.ts, src/lib/joinLeague.ts et
// /api/grade-games (« 😤 Untel t'est passé devant dans « ligue ». »).
const ACTIVITY_PATTERNS: {
  kind: ActivityKind;
  pattern: RegExp;
  text: (match: RegExpExecArray) => string;
}[] = [
  {
    kind: "friend-request",
    pattern: /^(.+?) t'a envoyé une demande d'ami\.$/,
    text: () => "t’a demandé en ami",
  },
  {
    kind: "friend-accepted",
    pattern: /^(.+?) a accepté ta demande d'ami\.$/,
    text: () => "a accepté ta demande",
  },
  {
    kind: "league-join",
    pattern: /^(.+?) a rejoint ta ligue "(.+)"\.$/,
    text: (match) => `a rejoint ta ligue «\u00a0${match[2]}\u00a0»`,
  },
  {
    kind: "overtaken",
    pattern: /^\S+ (.+?) t'est passé devant dans (.+)\.$/,
    text: (match) => `passe devant toi dans ${match[2]}`,
  },
];

export function toActivityItem(notification: {
  id: string;
  message: string;
  created_at: string;
  read_at: string | null;
}): ActivityItem {
  const base = {
    id: notification.id,
    createdAt: notification.created_at,
    unread: !notification.read_at,
  };
  for (const { kind, pattern, text } of ACTIVITY_PATTERNS) {
    const match = pattern.exec(notification.message);
    if (match) return { ...base, kind, name: match[1], text: text(match) };
  }
  return { ...base, kind: "other", name: null, text: notification.message };
}

export function relativeTime(iso: string, now: Date): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "à l’instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  if (hours < 48) return "hier";
  return formatDayLabel(iso);
}

function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((Date.parse(toKey) - Date.parse(fromKey)) / 86400000);
}

export function nightAgeInDays(iso: string, now: Date): number {
  return daysBetween(nightKey(iso), nightKey(now.toISOString()));
}
