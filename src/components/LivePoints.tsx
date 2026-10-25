"use client";

import { useSyncExternalStore } from "react";
import { getLiveScores, getServerLiveScores, subscribeLiveScores } from "@/lib/liveScoresStore";

// Points du pronostic si le match finissait maintenant, sous le score d'un
// match en cours (mis à jour avec lui, voir liveScoresStore.ts). Seul le
// temps réglementaire compte : en prolongation ou aux tirs au but, le match
// est nul. `basePoints` / `bonus` : points du bon vainqueur et bonus du
// score exact de ce pronostic, avant le boost x2.

type Outcome = "home" | "away" | "draw";

function outcome(home: number, away: number): Outcome {
  return home > away ? "home" : home < away ? "away" : "draw";
}

export default function LivePoints({
  gameId,
  initialHome,
  initialAway,
  predictedHome,
  predictedAway,
  basePoints,
  bonus,
  boosted,
}: {
  gameId: number;
  initialHome: number | null;
  initialAway: number | null;
  predictedHome: number;
  predictedAway: number;
  basePoints: number;
  bonus: number;
  boosted: boolean;
}) {
  const scores = useSyncExternalStore(subscribeLiveScores, getLiveScores, getServerLiveScores);
  const live = scores[gameId];
  const home = live ? live.home : initialHome;
  const away = live ? live.away : initialAway;

  // Match fini : le score l'annonce déjà (« points calculés sous 5 min »).
  if (live?.state === "OFF" || home === null || away === null) return null;

  const extraTime = /Prolongation|Tirs au but/.test(live?.detail ?? "");
  // En prolongation, le score affiché vaut égalité à la fin du temps réglementaire.
  const regulation = extraTime ? { home: Math.min(home, away), away: Math.min(home, away) } : { home, away };
  const winning = outcome(regulation.home, regulation.away) === outcome(predictedHome, predictedAway);
  const exact = winning && regulation.home === predictedHome && regulation.away === predictedAway;
  const multiplier = boosted ? 2 : 1;
  const points = winning ? (basePoints + (exact ? bonus : 0)) * multiplier : 0;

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
