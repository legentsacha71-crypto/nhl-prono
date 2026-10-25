"use client";

import { useSyncExternalStore } from "react";
import { getLiveScores, getServerLiveScores, subscribeLiveScores } from "@/lib/liveScoresStore";
import type { LiveGame } from "@/lib/liveTypes";

// Points du pronostic si le match finissait maintenant, sous le score d'un
// match en cours (mis à jour avec lui, voir liveScoresStore.ts). Seul le
// temps réglementaire compte : en prolongation ou aux tirs au but, le match
// est nul. `basePoints` / `bonus` : points du bon vainqueur et bonus du
// score exact de ce pronostic, avant le boost x2.

export type LiveBet = {
  gameId: number;
  initialHome: number | null;
  initialAway: number | null;
  predictedHome: number;
  predictedAway: number;
  basePoints: number;
  bonus: number;
  boosted: boolean;
};

type Outcome = "home" | "away" | "draw";

function outcome(home: number, away: number): Outcome {
  return home > away ? "home" : home < away ? "away" : "draw";
}

// Points si le match s'arrêtait sur le score en direct ; null tant que le
// score n'est pas connu ou une fois le match fini (les vrais points arrivent).
export function pointsIfEndedNow(bet: LiveBet, live: LiveGame | undefined): { points: number; exact: boolean } | null {
  const home = live ? live.home : bet.initialHome;
  const away = live ? live.away : bet.initialAway;
  if (live?.state === "OFF" || home === null || away === null) return null;
  const extraTime = /Prolongation|Tirs au but/.test(live?.detail ?? "");
  // En prolongation, le score affiché vaut égalité à la fin du temps réglementaire.
  const regHome = extraTime ? Math.min(home, away) : home;
  const regAway = extraTime ? Math.min(home, away) : away;
  const winning = outcome(regHome, regAway) === outcome(bet.predictedHome, bet.predictedAway);
  const exact = winning && regHome === bet.predictedHome && regAway === bet.predictedAway;
  const points = winning ? (bet.basePoints + (exact ? bet.bonus : 0)) * (bet.boosted ? 2 : 1) : 0;
  return { points, exact };
}

export function useLiveScores() {
  return useSyncExternalStore(subscribeLiveScores, getLiveScores, getServerLiveScores);
}

export default function LivePoints(bet: LiveBet) {
  const scores = useLiveScores();
  const result = pointsIfEndedNow(bet, scores[bet.gameId]);
  // Match fini : le score l'annonce déjà (« points calculés sous 5 min »).
  if (!result) return null;
  const { points, exact } = result;
  const winning = points > 0;

  return (
    <div className="mt-2 flex justify-center">
      <p
        className={`rounded-full px-3 py-1 text-xs font-medium ${
          exact
            ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40"
            : winning
              ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
              : "bg-neutral-800 text-neutral-400"
        }`}
      >
        {winning ? (
          <>
            Si ça finit comme ça : <span className="font-display text-sm tracking-wide">+{points} pts</span>
            {exact && " 🎯"}
          </>
        ) : (
          "0 pt pour l'instant"
        )}
      </p>
    </div>
  );
}
