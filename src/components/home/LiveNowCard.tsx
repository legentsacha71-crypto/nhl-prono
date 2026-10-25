"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { pointsIfEndedNow, useLiveScores, type LiveBet } from "@/components/LivePoints";

// « En direct » sur l'accueil, seulement pendant les matchs : les matchs en
// cours où le joueur a un prono, avec le score et ses points s'ils
// finissaient maintenant (mis à jour avec les scores, voir liveScoresStore).

export type LiveRow = LiveBet & { homeAbbrev: string; awayAbbrev: string };

export default function LiveNowCard({ rows, dayKey }: { rows: LiveRow[]; dayKey: string }) {
  const scores = useLiveScores();
  const lines = rows.map((row) => {
    const live = scores[row.gameId];
    return {
      row,
      home: live ? live.home : row.initialHome,
      away: live ? live.away : row.initialAway,
      finished: live?.state === "OFF",
      result: pointsIfEndedNow(row, live),
    };
  });
  const total = lines.reduce((sum, l) => sum + (l.result?.points ?? 0), 0);
  const anyLive = lines.some((l) => !l.finished);

  return (
    <Link
      href={`/matches?jour=${dayKey}`}
      prefetch={false}
      className="block w-full max-w-md rounded-2xl border border-red-900/50 bg-red-950/20 p-4 shadow-lg shadow-black/20 transition-transform active:scale-[0.98]"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-red-300">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
          </span>
          En direct
        </p>
        {anyLive && (
          <p className="text-right text-xs text-neutral-400">
            <span className="font-display text-2xl leading-none text-emerald-400">+{total}</span> pts
            <span className="block text-[11px]">si ça finit comme ça</span>
          </p>
        )}
      </div>
      <ul className="mt-3 space-y-2">
        {lines.map(({ row, home, away, finished, result }) => (
          <li key={row.gameId} className="flex items-center justify-between gap-3 rounded-xl bg-neutral-900/80 px-3 py-2">
            <div className="min-w-0">
              <p className="font-display text-lg leading-tight tracking-wide text-neutral-50">
                {row.homeAbbrev}{" "}
                <span className={finished ? "text-neutral-200" : "text-red-400"}>
                  {home ?? "–"} - {away ?? "–"}
                </span>{" "}
                {row.awayAbbrev}
              </p>
              <p className="text-[11px] text-neutral-500">
                Ton prono : {row.predictedHome}-{row.predictedAway}
                {row.boosted && " · 🔥 x2"}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                finished
                  ? "bg-neutral-800 text-neutral-400"
                  : result?.exact
                    ? "bg-amber-500/15 text-amber-300"
                    : result && result.points > 0
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-neutral-800 text-neutral-400"
              }`}
            >
              {finished ? "Terminé" : result && result.points > 0 ? `+${result.points}${result.exact ? " 🎯" : ""}` : "0 pt"}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-center justify-end text-xs font-semibold text-neutral-300">
        Suivre les matchs <ChevronRight size={14} aria-hidden="true" />
      </p>
    </Link>
  );
}
