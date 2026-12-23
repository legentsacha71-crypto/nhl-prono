import { getTeamColors, NHL_TEAMS } from "./nhlTeams";
import { getMagnusTeamColors, MAGNUS_TEAMS } from "./magnusTeams";
import type { League } from "./matchDayTypes";

// La lumière d'une équipe ou d'un joueur. Toute l'appli est une aréna la
// nuit : chaque équipe y a sa lumière, tirée des couleurs de son maillot
// (nhlTeams.ts, magnusTeams.ts) et ramenée à la même intensité pour toutes,
// pour que Boston (noir) éclaire autant que Montréal (rouge). Calculs faits
// en OKLCH : clarté, saturation et teinte bougent séparément.

// Quatre tons, du plus clair au plus sombre : halo, plein, fond, nuit.
export type Light = readonly [halo: string, full: string, deep: string, night: string];

type Colors = { primary: string; secondary: string };
type Lch = [number, number, number];

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function toLch(hex: string): Lch {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [lightness, Math.hypot(a, bb), Math.atan2(bb, a)];
}

function toHex([lightness, chroma, hue]: Lch): string {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${rgb
    .map((v) =>
      Math.round(clamp01(gamma(clamp01(v))) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function lift(hex: string, min: number): string {
  const [l, c, h] = toLch(hex);
  if (l >= min) return hex;
  return toHex([min, c < 0.02 ? c : Math.min(c * 1.15, 0.2), h]);
}

function distance(a: string, b: string): number {
  const p = toLch(a);
  const q = toLch(b);
  return Math.hypot(
    p[0] - q[0],
    p[1] * Math.cos(p[2]) - q[1] * Math.cos(q[2]),
    p[1] * Math.sin(p[2]) - q[1] * Math.sin(q[2]),
  );
}

// Couleur qui éclaire : la première du maillot, sauf si elle est noire.
function tint({ primary, secondary }: Colors): string {
  const [l, c] = toLch(primary);
  return l < 0.27 && c < 0.03 && toLch(secondary)[0] > 0.3 ? secondary : primary;
}

export function shades(hex: string): Light {
  const [l, c, h] = toLch(hex);
  const k = c < 0.03 ? c : Math.max(c, 0.09);
  return [
    toHex([Math.max(0.68, Math.min(0.84, l + 0.22)), Math.min(k * 0.95, 0.17), h]),
    toHex([Math.min(0.62, Math.max(0.46, l)), Math.min(k * 1.12, 0.21), h]),
    toHex([0.265, Math.min(k * 0.72, 0.12), h]),
    toHex([0.155, Math.min(k * 0.35, 0.045), h]),
  ];
}

// Deux clubs dont la lumière se confondrait avec trop d'autres (rouges et
// verts de Ligue Magnus) prennent leur deuxième couleur connue.
const LIGHT_COLORS: Record<string, Colors> = {
  AMI: { primary: "#AEB4BF", secondary: "#E00010" },
  CER: { primary: "#4FD8A8", secondary: "#C8102E" },
};

function colorsOf(league: League, abbrev: string): Colors {
  return LIGHT_COLORS[abbrev] ?? (league === "magnus" ? getMagnusTeamColors(abbrev) : getTeamColors(abbrev));
}

const teamCache = new Map<string, Light>();
const matchCache = new Map<string, [Light, Light]>();

export function teamLight(league: League, abbrev: string): Light {
  const key = `${league}:${abbrev}`;
  let light = teamCache.get(key);
  if (!light) teamCache.set(key, (light = shades(tint(colorsOf(league, abbrev)))));
  return light;
}

// Lumières d'un match, domicile puis extérieur. Deux équipes de la même
// couleur (Montréal – Détroit) : l'équipe à l'extérieur prend la seconde
// couleur de son maillot, pour qu'on les distingue toujours.
export function matchLight(league: League, home: string, away: string): [Light, Light] {
  const key = `${league}:${home}:${away}`;
  const cached = matchCache.get(key);
  if (cached) return cached;
  const h = tint(colorsOf(league, home));
  const other = colorsOf(league, away);
  let a = tint(other);
  const tooClose = (x: string) => distance(lift(h, 0.4), lift(x, 0.4)) <= 0.13;
  if (tooClose(a)) {
    const second = a === other.primary ? other.secondary : other.primary;
    a = !tooClose(second) && toLch(second)[0] > 0.3 ? second : lift(a, 0.66);
  }
  const pair: [Light, Light] = [shades(h), shades(a)];
  matchCache.set(key, pair);
  return pair;
}

// Joueur sans équipe préférée : un gris bleuté.
export const NO_TEAM_LIGHT: Light = shades("#7C8798");

// Équipe préférée telle qu'elle est enregistrée dans le profil : « MTL »
// pour la NHL, « magnus:GRE » pour la Ligue Magnus.
export function favoriteOf(favorite: string | null | undefined): { league: League; abbrev: string } | null {
  if (!favorite) return null;
  return favorite.startsWith("magnus:")
    ? { league: "magnus", abbrev: favorite.slice(7) }
    : { league: "nhl", abbrev: favorite };
}

export function playerLight(favorite: string | null | undefined): Light {
  const team = favoriteOf(favorite);
  return team ? teamLight(team.league, team.abbrev) : NO_TEAM_LIGHT;
}

// Lumière d'un joueur comparé à un autre (Face-à-face, course d'une ligue) :
// s'ils ont la même couleur, le second change de ton.
export function rivalLight(mine: string | null | undefined, theirs: string | null | undefined): Light {
  const a = favoriteOf(mine);
  const b = favoriteOf(theirs);
  if (!b) return NO_TEAM_LIGHT;
  if (!a) return teamLight(b.league, b.abbrev);
  const h = tint(colorsOf(a.league, a.abbrev));
  const other = colorsOf(b.league, b.abbrev);
  const first = tint(other);
  const tooClose = (x: string) => distance(lift(h, 0.4), lift(x, 0.4)) <= 0.13;
  if (!tooClose(first)) return shades(first);
  const second = first === other.primary ? other.secondary : other.primary;
  return shades(!tooClose(second) && toLch(second)[0] > 0.3 ? second : lift(first, 0.66));
}

// ---------- fonds

export const NIGHT = "#07080A";

// Moitié éclairée d'une affiche ; x : position du halo, en %.
export function lit(light: Light, x: number): string {
  return `radial-gradient(46% 31% at ${x}% 23%,${light[0]} 0%,${light[1]} 55%,transparent 100%),linear-gradient(180deg,${light[1]} 0%,${light[1]} 12%,${light[2]} 47%,${NIGHT} 97%)`;
}

// La même, éteinte (l'équipe qui perd).
export function unlit(light: Light): string {
  return `linear-gradient(180deg,${light[2]} 0%,${light[3]} 55%,${NIGHT} 97%)`;
}

// Lumière posée sur une ligne, depuis la gauche ou la droite.
export function rowLight(light: Light, side: "home" | "away"): string {
  return `radial-gradient(95% 150% at ${side === "home" ? 6 : 94}% 50%,${light[0]} 0%,${light[1]} 15%,${light[2]} 41%,transparent 100%)`;
}

// Fond de ma ligne, dans un classement.
export function myRowLight(light: Light): string {
  return `radial-gradient(84% 200% at -13% 50%,${light[1]} 0%,${light[2]} 58%,transparent 100%),#14161C`;
}

// Fond du palet d'un joueur sans photo.
export function puckFill(light: Light): string {
  return `radial-gradient(92% 92% at 28% 6%,${light[1]},${light[2]} 82%)`;
}

// ---------- blasons en relief

// Ce qui représente une équipe : son logo, ou son sigle en lettres 3D (sans
// marque déposée). Les deux jeux d'images sont dans public/3d, en deux vues :
// « MTL-h » / « MTL-a » pour les logos (domicile, extérieur), « sMTL-h » /
// « sMTL-a » pour les lettres. Changer ce mot suffit à passer de l'un à
// l'autre dans toute l'appli : Apple a déjà refusé une version pour une
// question de droits (octobre 2026).
const CREST: "logos" | "lettres" = "logos";

const WITH_CREST = new Set([...NHL_TEAMS, ...MAGNUS_TEAMS].map((t) => t.abbrev));

// « BRI » est l'ancien sigle de Briançon. null : équipe sans image.
export function crestSrc(abbrev: string, side: "home" | "away"): string | null {
  if (!WITH_CREST.has(abbrev)) return null;
  const name = abbrev === "BRI" ? "DRB" : abbrev;
  return `/3d/${CREST === "logos" ? "" : "s"}${name}-${side === "home" ? "h" : "a"}.webp`;
}

export function digitSrc(digit: string | number, kind: "home" | "away" | "gold"): string {
  return kind === "gold" ? `/3d/g${digit}-h.webp` : `/3d/n${digit}-${kind === "home" ? "h" : "a"}.webp`;
}
