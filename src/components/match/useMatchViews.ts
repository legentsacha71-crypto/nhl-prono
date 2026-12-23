"use client";

import { useSyncExternalStore } from "react";
import { getLiveScores, getServerLiveScores, subscribeLiveScores } from "@/lib/liveScoresStore";
import { phaseOf, viewMatch, type MatchItem, type MatchView } from "@/lib/matchView";
import { mergePick } from "@/lib/picks";
import { usePicks } from "@/lib/usePicks";
import { useClock } from "./useClock";

export type MatchRowData = { item: MatchItem; view: MatchView };

const idle = () => () => {};

// Matchs prêts à afficher : prono du téléphone, score en direct et heure
// comptés. Les scores en direct ne sont demandés que si un match a commencé.
// `at` : heure du serveur, pour le premier affichage.
export function useMatchViews(items: MatchItem[], at: number): MatchRowData[] {
  const picks = usePicks();
  const now = useClock(at);
  const started = items.some((item) => ["live", "closed"].includes(phaseOf(item.game, undefined, now)));
  const live = useSyncExternalStore(started ? subscribeLiveScores : idle, getLiveScores, getServerLiveScores);
  return items.map((raw) => {
    const item = { ...raw, prediction: mergePick(raw.prediction, picks[raw.game.id]) };
    return { item, view: viewMatch(item, live[item.game.id], now) };
  });
}
