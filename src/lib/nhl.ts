import { nhlFetch } from "./nhlFetch";
import { addDays, matchDayKey } from "./gameDates";
export type NhlGame = {
  id: number;
  startTimeUTC: string;
  gameState: string;
  awayTeam: { abbrev: string; name: string; score?: number };
  homeTeam: { abbrev: string; name: string; score?: number };
  endedIn?: "OT" | "SO";
};

type NhlTeam = {
  abbrev: string;
  commonName: { default: string };
  placeName: { default: string };
  score?: number;
};

type NhlApiGame = {
  id: number;
  startTimeUTC: string;
  gameState: string;
  // 1 = pré-saison, 2 = saison régulière, 3 = séries éliminatoires.
  gameType: number;
  awayTeam: NhlTeam;
  homeTeam: NhlTeam;
  gameOutcome?: { lastPeriodType?: string };
};

type NhlScheduleResponse = {
  gameWeek: { games: NhlApiGame[] }[];
  regularSeasonStartDate: string;
  regularSeasonEndDate: string;
};

const NHL_PRESEASON_GAME_TYPE = 1;

function toGame(g: NhlApiGame): NhlGame {
  const lastPeriod = g.gameOutcome?.lastPeriodType;
  return {
    ...(lastPeriod === "OT" || lastPeriod === "SO" ? { endedIn: lastPeriod } : {}),
    id: g.id,
    startTimeUTC: g.startTimeUTC,
    gameState: g.gameState,
    awayTeam: {
      abbrev: g.awayTeam.abbrev,
      name: `${g.awayTeam.placeName.default} ${g.awayTeam.commonName.default}`,
      score: g.awayTeam.score,
    },
    homeTeam: {
      abbrev: g.homeTeam.abbrev,
      name: `${g.homeTeam.placeName.default} ${g.homeTeam.commonName.default}`,
      score: g.homeTeam.score,
    },
  };
}

// Un match "en cours" (LIVE/CRIT) reste affiché quelle que soit l'heure
// locale (sa durée réelle est imprévisible) ; seul "terminé" (OFF) en sort.
// Un match pas encore commencé continue de suivre l'heure de coup d'envoi.
// La pré-saison n'est pas pronostiquable (matchs amicaux, effectifs
// incomplets) : seule la saison régulière (et plus tard les séries, non
// gérées ici pour l'instant) doit apparaître.
function isPredictable(g: NhlApiGame, now: number): boolean {
  if (g.gameType === NHL_PRESEASON_GAME_TYPE) return false;
  if (g.gameState === "OFF") return false;
  if (g.gameState === "LIVE" || g.gameState === "CRIT") return true;
  return new Date(g.startTimeUTC).getTime() > now;
}

export async function getUpcomingGames(): Promise<NhlGame[]> {
  const res = await nhlFetch("schedule/now", {
    next: { revalidate: 60 },
  });

  if (!res.ok) {
    throw new Error(`Erreur API NHL: ${res.status}`);
  }

  const data: NhlScheduleResponse = await res.json();
  const now = Date.now();

  const upcoming = data.gameWeek
    .flatMap((day) => day.games)
    .filter((g) => isPredictable(g, now));

  if (upcoming.length > 0) {
    return upcoming.map(toGame);
  }

  // Rien de pronostiquable dans la fenêtre glissante de "now" (ex. seule
  // la pré-saison y est encore, maintenant filtrée) : plutôt que de
  // laisser "À venir" vide jusqu'à ce que cette fenêtre glisse
  // naturellement jusqu'à la saison régulière (ça peut prendre plus d'une
  // semaine), on va chercher directement sa première semaine dès qu'elle
  // est publiée, pour que les matchs d'ouverture soient pronostiquables
  // dès que possible.
  if (
    data.regularSeasonStartDate &&
    new Date(data.regularSeasonStartDate).getTime() > now
  ) {
    const openingRes = await nhlFetch(
      `schedule/${data.regularSeasonStartDate}`,
      { next: { revalidate: 60 } },
    );
    if (!openingRes.ok) return [];
    const openingData: NhlScheduleResponse = await openingRes.json();
    return openingData.gameWeek
      .flatMap((day) => day.games)
      .filter((g) => isPredictable(g, now))
      .map(toGame);
  }

  return [];
}

// Tant que le calendrier de la nouvelle saison n'est pas publié, l'API
// renvoie encore la date de la saison précédente (donc déjà passée) :
// dans ce cas on retourne null plutôt qu'un compte à rebours cassé.
export async function getRegularSeasonStartDate(): Promise<string | null> {
  const res = await nhlFetch("schedule/now", {
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    throw new Error(`Erreur API NHL: ${res.status}`);
  }

  const data: NhlScheduleResponse = await res.json();

  if (new Date(data.regularSeasonStartDate).getTime() <= Date.now()) {
    return null;
  }

  return data.regularSeasonStartDate;
}

// Récupère tous les matchs de la saison régulière (environ 1300 matchs)
// pour les jours de match du bandeau de la page Matchs (/api/game-days).
// L'API NHL ne renvoie qu'une semaine glissante de 7 jours par appel (endpoint /schedule/{date}) : plutôt que d'enchaîner
// les appels un par un en suivant nextStartDate (lent), on calcule
// nous-mêmes toutes les dates de début de semaine entre le début et la fin
// de saison régulière, puis on lance tous les appels en parallèle.
export async function getSeasonSchedule(): Promise<NhlGame[]> {
  const res = await nhlFetch("schedule/now", {
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    throw new Error(`Erreur API NHL: ${res.status}`);
  }

  const data: NhlScheduleResponse = await res.json();

  if (!data.regularSeasonStartDate || !data.regularSeasonEndDate) {
    return [];
  }

  const weekStartDates: string[] = [];
  const cursor = new Date(`${data.regularSeasonStartDate}T00:00:00Z`);
  const end = new Date(`${data.regularSeasonEndDate}T00:00:00Z`);
  while (cursor.getTime() <= end.getTime()) {
    weekStartDates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }

  const weeks = await Promise.all(
    weekStartDates.map(async (date) => {
      const weekRes = await nhlFetch(
        `schedule/${date}`,
        { next: { revalidate: 3600 } },
      );
      if (!weekRes.ok) return [];
      const weekData: NhlScheduleResponse = await weekRes.json();
      return weekData.gameWeek.flatMap((day) => day.games);
    }),
  );

  return weeks
    .flat()
    .filter((g) => g.gameType !== NHL_PRESEASON_GAME_TYPE)
    .map(toGame)
    .sort(
      (a, b) =>
        new Date(a.startTimeUTC).getTime() - new Date(b.startTimeUTC).getTime(),
    );
}

// Matchs d'un jour de match (voir matchDayKey) pour le bandeau des jours de
// la page Matchs : passés (avec leur score), en cours ou à venir. Ils sont
// tous dans la semaine de l'API qui commence ce jour-là (date américaine).
// Les jours passés changent rarement : gardés une heure ; les autres, une
// minute.
export async function getGamesForDay(dayKey: string, todayKey: string): Promise<NhlGame[]> {
  const settled = dayKey < addDays(todayKey, -1);
  const res = await nhlFetch(`schedule/${dayKey}`, {
    next: { revalidate: settled ? 3600 : 60 },
  });
  if (!res.ok) {
    throw new Error(`Erreur API NHL: ${res.status}`);
  }
  const data: NhlScheduleResponse = await res.json();
  return data.gameWeek
    .flatMap((day) => day.games)
    .filter((g) => g.gameType !== NHL_PRESEASON_GAME_TYPE && matchDayKey(g.startTimeUTC) === dayKey)
    .map(toGame)
    .sort((a, b) => new Date(a.startTimeUTC).getTime() - new Date(b.startTimeUTC).getTime());
}
