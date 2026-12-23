import { unstable_isUnrecognizedActionError } from "next/navigation";
import { submitPrediction } from "@/app/matches/actions";
import type { CardPrediction } from "./matchDayTypes";
import { MAX_PREDICTED_SCORE } from "./predictionRules";

// Pronos choisis sur ce téléphone, enregistrés tout seuls (pas de bouton
// « Valider »). Le choix s'affiche tout de suite partout (accueil, Matchs,
// stories) et part au serveur après une courte pause ; quitter l'écran
// n'annule rien. Le verrou au coup d'envoi reste appliqué par le serveur
// (voir submitPrediction).

export type PickStatus =
  | "draft" // un seul des deux scores
  | "saving"
  | "saved"
  | "error" // pas enregistré, on peut réessayer
  | "locked"; // match commencé entre-temps

export type LocalPick = {
  home: number | null;
  away: number | null;
  status: PickStatus;
  // Heure d'enregistrement donnée par le serveur.
  savedAt: string | null;
};
export type PickTarget = { id: number; startTimeUTC: string };
export type LocalPicks = Readonly<Record<number, LocalPick>>;

const SAVE_DELAY_MS = 700;
const RETRY_DELAY_MS = 1500;

const EMPTY: LocalPicks = {};
let picks: LocalPicks = EMPTY;
const listeners = new Set<() => void>();
const waiting = new Map<number, { timer: ReturnType<typeof setTimeout>; target: PickTarget }>();
// Numéro du dernier choix de chaque match : un second essai ne doit pas
// écraser un score choisi entre-temps.
const versions = new Map<number, number>();
let savedCount = 0;
let watching = false;

export function getPicks(): LocalPicks {
  return picks;
}
export function getServerPicks(): LocalPicks {
  return EMPTY;
}
export function subscribePicks(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
// Nombre de pronos enregistrés depuis l'ouverture de l'appli.
export function getSavedCount(): number {
  return savedCount;
}

function update(id: number, change: Partial<LocalPick>) {
  const before = picks[id] ?? { home: null, away: null, status: "draft", savedAt: null };
  picks = { ...picks, [id]: { ...before, ...change } };
  listeners.forEach((listener) => listener());
}

export function hasStarted(target: PickTarget): boolean {
  return Date.now() >= Date.parse(target.startTimeUTC);
}

async function save(target: PickTarget) {
  waiting.delete(target.id);
  const pick = picks[target.id];
  if (!pick || pick.home === null || pick.away === null) return;
  const version = versions.get(target.id);
  const latest = () => versions.get(target.id) === version;

  const form = new FormData();
  form.set("gameId", String(target.id));
  form.set("startTimeUTC", target.startTimeUTC);
  form.set("awayScore", String(pick.away));
  form.set("homeScore", String(pick.home));

  // Coupure réseau passagère (fréquente sur mobile) : un second essai avant
  // de dire que le prono n'est pas enregistré.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      if (!latest()) return;
    }
    try {
      const savedAt = await submitPrediction(form);
      savedCount += 1;
      if (latest()) update(target.id, { status: "saved", savedAt });
      return;
    } catch (err) {
      // Appli restée ouverte pendant une mise en ligne : le serveur ne
      // connaît plus cette version de l'action et refusera chaque score.
      // Recharger la page récupère la nouvelle version.
      if (unstable_isUnrecognizedActionError(err)) {
        window.location.reload();
        return;
      }
    }
  }
  if (latest()) update(target.id, { status: hasStarted(target) ? "locked" : "error" });
}

// Envoie tout de suite ce qui attendait (story suivante, appli quittée).
export function flushPicks() {
  for (const { timer, target } of [...waiting.values()]) {
    clearTimeout(timer);
    void save(target);
  }
}

function flushWhenHidden() {
  if (document.visibilityState === "hidden") flushPicks();
}

const clampScore = (n: number | null) => (n === null ? null : Math.min(MAX_PREDICTED_SCORE, Math.max(0, Math.round(n))));

// Choisit un score (null : pas encore choisi). Renvoie false si le match a
// commencé.
export function setPick(target: PickTarget, home: number | null, away: number | null): boolean {
  versions.set(target.id, (versions.get(target.id) ?? 0) + 1);
  const previous = waiting.get(target.id);
  if (previous) clearTimeout(previous.timer);
  waiting.delete(target.id);
  if (hasStarted(target)) {
    update(target.id, { status: "locked" });
    return false;
  }
  const complete = home !== null && away !== null;
  update(target.id, {
    home: clampScore(home),
    away: clampScore(away),
    status: complete ? "saving" : "draft",
  });
  if (complete) {
    if (!watching) {
      watching = true;
      document.addEventListener("visibilitychange", flushWhenHidden);
    }
    waiting.set(target.id, { target, timer: setTimeout(() => void save(target), SAVE_DELAY_MS) });
  }
  return true;
}

export function retryPick(target: PickTarget) {
  const pick = picks[target.id];
  if (pick) setPick(target, pick.home, pick.away);
}

// Prono à afficher : celui du téléphone, sauf si le serveur en a un aussi
// récent ou plus récent (changé sur un autre appareil, ou noté depuis).
export function mergePick(server: CardPrediction | undefined, local: LocalPick | undefined): CardPrediction | undefined {
  if (!local || local.home === null || local.away === null || local.status === "locked") return server;
  if (server && server.points !== null) return server;
  if (
    local.status === "saved" &&
    local.savedAt &&
    server?.updated_at &&
    Date.parse(server.updated_at) >= Date.parse(local.savedAt)
  ) {
    return server;
  }
  return {
    home_score: local.home,
    away_score: local.away,
    boosted: server?.boosted ?? false,
    points: null,
    is_exact_score: null,
  };
}
