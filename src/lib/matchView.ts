import { addDays, formatTime, isFinished, isLive, matchDayKey, parisDateKey, spokenDay, type Game } from "./gameDates";
import type { LiveGame } from "./liveTypes";
import type { CardPrediction, FriendPick, League, LeagueDay, MatchDay, Stakes } from "./matchDayTypes";
import { oddsTable, outcomeOf, stakesFor, type Odds, type OddsTable, type Outcome } from "./odds";
import { teamShortName } from "./teamNames";
import type { CompetitionChoice } from "./competitionChoice";

// Tout ce qu'il faut savoir d'un match pour l'afficher, quel que soit
// l'endroit (affiche de l'accueil, ligne de Matchs, story, fiche) : où il en
// est, qui est éclairé, ce que le prono peut rapporter ou a rapporté.

export type MatchItem = {
  league: League;
  game: Game;
  prediction?: CardPrediction;
  odds?: Odds;
  friends?: FriendPick[];
  friendCount?: number;
};

export type Phase =
  | "provisional" // date pas confirmée par la ligue : pas de prono possible
  | "open" // on peut parier
  | "closed" // coup d'envoi passé, match pas encore signalé en cours
  | "live"
  | "finished";

export type MatchView = {
  phase: Phase;
  homeName: string;
  awayName: string;
  // Score affiché (prolongation et tirs au but compris) ; null : inconnu.
  score: readonly [number, number] | null;
  // Score après 60 minutes, le seul qui compte pour les pronos.
  regulation: readonly [number, number] | null;
  overtime: boolean;
  pick: readonly [number, number] | null;
  boosted: boolean;
  // Issue qui éclaire l'affiche : celle du match, sinon celle du prono.
  outcome: Outcome | null;
  table: OddsTable | null;
  // Points en jeu pour le prono, boost compris.
  stakes: Stakes | null;
  // Points gagnés, ou gagnés si le match s'arrêtait là ; null : pas de prono,
  // ou points pas encore calculés.
  gain: number | null;
  exact: boolean;
  // État du match : « 3e période · 12:41 », « Terminé »…
  status: string;
};

const EXTRA_TIME = /Prolongation|Tirs au but/;

export function phaseOf(game: Game, live: LiveGame | undefined, now: number): Phase {
  if (live?.state === "OFF" || isFinished(game)) return "finished";
  if (live?.state === "LIVE" || isLive(game)) return "live";
  if (game.isProvisional) return "provisional";
  return Date.parse(game.startTimeUTC) > now ? "open" : "closed";
}

export function viewMatch(item: MatchItem, live: LiveGame | undefined, now: number): MatchView {
  const { game, league, prediction, odds } = item;
  const phase = phaseOf(game, live, now);
  const started = phase === "live" || phase === "finished";

  const home = live ? live.home : game.scoreUnavailable ? null : (game.homeTeam.score ?? null);
  const away = live ? live.away : game.scoreUnavailable ? null : (game.awayTeam.score ?? null);
  const score = started && home !== null && away !== null ? ([home, away] as const) : null;

  const pick = prediction ? ([prediction.home_score, prediction.away_score] as const) : null;
  const pickOutcome = pick ? outcomeOf(pick[0], pick[1]) : null;
  const points = prediction?.points ?? null;
  const overtime =
    phase === "finished"
      ? Boolean(game.endedIn) ||
        // Prolongation pas signalée par la source : un nul payé alors que le
        // score final a un vainqueur ne laisse pas de doute.
        (score !== null && score[0] !== score[1] && pickOutcome === "draw" && (points ?? 0) > 0)
      : EXTRA_TIME.test(live?.detail ?? "");
  // En prolongation comme aux tirs au but, on gagne d'un seul but : le score
  // après 60 minutes est l'égalité juste en dessous.
  const regulation = score && overtime ? ([Math.min(...score), Math.min(...score)] as const) : score;

  const boosted = Boolean(prediction?.boosted);
  const table = oddsTable(odds);
  const raw = pick ? stakesFor(table, pick[0], pick[1]) : null;
  const times = boosted ? 2 : 1;
  const stakes = raw && { basePoints: raw.basePoints * times, bonus: raw.bonus * times };

  const outcome = regulation ? outcomeOf(regulation[0], regulation[1]) : started ? null : pickOutcome;
  const right = regulation !== null && pickOutcome !== null && pickOutcome === outcome;
  const spotOn = right && pick !== null && pick[0] === regulation[0] && pick[1] === regulation[1];

  let gain: number | null = null;
  let exact = false;
  if (points !== null) {
    gain = points;
    exact = Boolean(prediction?.is_exact_score);
  } else if (phase === "live" && pick && regulation && stakes) {
    gain = right ? stakes.basePoints + (spotOn ? stakes.bonus : 0) : 0;
    exact = spotOn;
  }

  return {
    phase,
    homeName: teamShortName(league, game.homeTeam.abbrev, game.homeTeam.name),
    awayName: teamShortName(league, game.awayTeam.abbrev, game.awayTeam.name),
    score,
    regulation,
    overtime,
    pick,
    boosted,
    outcome,
    table,
    stakes,
    gain,
    exact,
    status:
      phase === "finished"
        ? "Terminé"
        : phase === "live"
          ? (live?.detail ?? "En direct")
          : phase === "closed"
            ? "Ça commence"
            : formatTime(game.startTimeUTC),
  };
}

// Ce que vaut le prono d'un match commencé, en deux mots.
export function verdictOf(view: MatchView): string {
  if (view.phase === "live") return "Pour le moment";
  if (view.gain === null) return "Points bientôt";
  if (view.exact) return "Score exact";
  if (view.gain === 0) return "Raté";
  return view.pick && view.pick[0] === view.pick[1] ? "Nul trouvé" : "Bon vainqueur";
}

// « 3e période · 12:41 » → « 3e 12:41 », « 3e période · 52e min » → « 52e min »,
// « Prolongation · 04:10 » → « Prol. 04:10 » : dans une ligne, la place manque.
export function shortStatus(view: MatchView): string {
  if (view.phase === "finished" && view.overtime && view.regulation) {
    return `${view.regulation[0]}-${view.regulation[1]} à 60 min`;
  }
  return view.status
    .replace(/^.* · (\d+e min)$/, "$1")
    .replace(/ période · /, " ")
    .replace(/ période/, " tiers")
    .replace(/Prolongation · /, "Prol. ")
    .replace(/ · /, " ");
}

// « 20 h », « 1 h 30 », « minuit ».
export function hourLabel(iso: string): string {
  const [h, m] = formatTime(iso).split(":");
  if (h === "00" && m === "00") return "minuit";
  return `${Number(h)} h${m === "00" ? "" : ` ${m}`}`;
}

// « Ce soir, 20 h », « Cette nuit, 1 h », « Demain, 20 h 30 », « Sam. 26, 19 h ».
// Après minuit, le soir auquel appartient le match lève le doute : « Nuit de
// demain, 1 h », « Nuit du 26 au 27, 1 h ».
// `today` : le jour dont on parle (spokenDay).
const SHORT_DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" });

export function whenLabel(iso: string, today: string): string {
  const hour = hourLabel(iso);
  const day = matchDayKey(iso);
  const date = parisDateKey(iso);
  const late = date !== day;
  if (day === today) {
    if (late) return `Cette nuit, ${hour}`;
    return `${Number(formatTime(iso).slice(0, 2)) >= 17 ? "Ce soir" : "Aujourd’hui"}, ${hour}`;
  }
  if (day === addDays(today, 1)) return `${late ? "Nuit de demain" : "Demain"}, ${hour}`;
  const number = (key: string) => Number(key.slice(8));
  if (late) return `Nuit du ${number(day)} au ${number(date) === 1 ? "1er" : number(date)}, ${hour}`;
  return `${capitalize(SHORT_DAY.format(new Date(`${day}T12:00:00Z`)))}, ${hour}`;
}

// Pour un match déjà joué : « ce soir », « cette nuit », « hier soir »,
// « hier », « 21 déc. ». `day` : son jour de match.
const SHORT_DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

export function playedLabel(league: League, day: string, now: Date): string {
  const today = parisDateKey(now.toISOString());
  if (day === today) return "ce soir";
  if (day !== addDays(today, -1)) return SHORT_DATE.format(new Date(`${day}T12:00:00Z`));
  if (league === "magnus") return "hier soir";
  // La nuit dernière, jusqu'à ce que la suivante commence.
  return Number(formatTime(now.toISOString()).slice(0, 2)) < 18 ? "cette nuit" : "hier";
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Titre d'un soir passé : « Ce soir », « Hier soir », « Dimanche », « 14 déc. ».
const WEEKDAY = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" });

export function eveningTitle(day: string, now: Date): string {
  const today = spokenDay(now);
  if (day === today) return "Ce soir";
  if (day === addDays(today, -1)) return "Hier soir";
  const at = new Date(`${day}T12:00:00Z`);
  return day > addDays(today, -7) ? capitalize(WEEKDAY.format(at)) : SHORT_DATE.format(at);
}

// ---------- un jour de match

export function itemsOf(day: MatchDay, choice: CompetitionChoice = "tout"): MatchItem[] {
  const of = (league: League, data: LeagueDay): MatchItem[] =>
    data.games.map((game) => ({
      league,
      game,
      prediction: data.predictions[game.id],
      odds: data.odds[game.id],
      friends: data.friends[game.id],
      friendCount: data.friendCounts[game.id],
    }));
  return [
    ...(choice === "magnus" ? [] : of("nhl", day.nhl)),
    ...(choice === "nhl" ? [] : of("magnus", day.magnus)),
  ];
}

export function byStart(a: MatchItem, b: MatchItem): number {
  return Date.parse(a.game.startTimeUTC) - Date.parse(b.game.startTimeUTC) || a.game.id - b.game.id;
}

export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n > 1 ? many : word}`;
}

// « de Lou », « d’Alex ».
export function ofPlayer(name: string): string {
  return /^[aeiouàâäéèêëîïôöùûüœ]/i.test(name) ? `d’${name}` : `de ${name}`;
}
