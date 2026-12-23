"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { useLiveScores } from "@/components/LivePoints";
import type { FriendPick } from "@/lib/matchDayTypes";

// Les pronos des potes sous un match commencé. En direct, chaque prono est
// coloré selon le score du moment (vert : bon vainqueur, or : score exact) ;
// une fois le match noté, avec les points gagnés. Avant le coup d'envoi,
// seulement combien de potes ont pronostiqué.

const SHOWN = 6;

type Outcome = "home" | "away" | "draw";
const outcome = (h: number, a: number): Outcome => (h > a ? "home" : h < a ? "away" : "draw");

export function FriendsCount({ count }: { count: number }) {
  return (
    <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
      <Users size={13} aria-hidden="true" />
      {count} pote{count > 1 ? "s ont" : " a"} déjà pronostiqué · leurs scores au coup d&apos;envoi
    </p>
  );
}

export default function FriendsPicks({
  gameId,
  picks,
  live,
  initialHome,
  initialAway,
}: {
  gameId: number;
  picks: FriendPick[];
  live: boolean;
  initialHome: number | null;
  initialAway: number | null;
}) {
  const [all, setAll] = useState(false);
  const scores = useLiveScores();
  const now = scores[gameId];
  const home = live ? (now ? now.home : initialHome) : null;
  const away = live ? (now ? now.away : initialAway) : null;
  const extraTime = /Prolongation|Tirs au but/.test(now?.detail ?? "");
  const regHome = home !== null && away !== null && extraTime ? Math.min(home, away) : home;
  const regAway = home !== null && away !== null && extraTime ? Math.min(home, away) : away;

  const tone = (p: FriendPick): "exact" | "good" | "none" | "pending" => {
    if (!live) {
      if (p.points === null) return "pending";
      return p.exact ? "exact" : p.points > 0 ? "good" : "none";
    }
    if (regHome === null || regAway === null) return "pending";
    if (outcome(p.home, p.away) !== outcome(regHome, regAway)) return "none";
    return p.home === regHome && p.away === regAway ? "exact" : "good";
  };

  const sorted = [...picks].sort((a, b) => (b.points ?? -1) - (a.points ?? -1) || a.username.localeCompare(b.username));
  const visible = all ? sorted : sorted.slice(0, SHOWN);

  return (
    <div className="mt-3">
      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
        <Users size={13} aria-hidden="true" />
        Tes potes
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {visible.map((p) => {
          const t = tone(p);
          return (
            <li
              key={p.userId}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${
                t === "exact"
                  ? "bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/40"
                  : t === "good"
                    ? "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/30"
                    : "bg-neutral-800 text-neutral-400"
              }`}
            >
              <span className="max-w-[6.5rem] truncate font-medium">{p.username}</span>
              <span className="font-display text-sm tracking-wide">
                {p.home}-{p.away}
              </span>
              {!live && p.points !== null && (
                <span className="font-semibold">{p.exact ? `🎯 +${p.points}` : p.points > 0 ? `+${p.points}` : "0"}</span>
              )}
              {live && t === "exact" && <span aria-hidden="true">🎯</span>}
            </li>
          );
        })}
        {!all && sorted.length > SHOWN && (
          <li>
            <button
              type="button"
              onClick={() => setAll(true)}
              className="rounded-full bg-neutral-800 px-2.5 py-1 text-xs font-semibold text-sky-300"
            >
              + {sorted.length - SHOWN} autre{sorted.length - SHOWN > 1 ? "s" : ""}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
