// NHL, Ligue Magnus ou les deux : choisi une fois, retenu partout. Gardé dans
// un cookie, que le serveur lit pour afficher directement le bon choix (pas
// de saut à l'écran), et en mémoire tant que l'appli est ouverte.

export type CompetitionChoice = "tout" | "nhl" | "magnus";

export const CHOICE_COOKIE = "championnat";

export function parseChoice(value: string | undefined | null): CompetitionChoice {
  return value === "nhl" || value === "magnus" ? value : "tout";
}

const YEAR_SECONDS = 365 * 24 * 60 * 60;

let current: CompetitionChoice | null = null;
const listeners = new Set<() => void>();

export function getChoice(): CompetitionChoice {
  if (current === null) {
    const saved = document.cookie.split("; ").find((c) => c.startsWith(`${CHOICE_COOKIE}=`));
    current = parseChoice(saved?.slice(CHOICE_COOKIE.length + 1));
  }
  return current;
}

export function setChoice(choice: CompetitionChoice) {
  if (getChoice() === choice) return;
  current = choice;
  document.cookie = `${CHOICE_COOKIE}=${choice}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`;
  listeners.forEach((listener) => listener());
}

export function subscribeChoice(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
