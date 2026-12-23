"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import { addDays } from "@/lib/gameDates";
import { hapticTap } from "@/lib/native";
import type { DayStat } from "@/lib/matchDayTypes";
import type { CompetitionChoice } from "@/lib/competitionChoice";

const MONTH = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const FULL_DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const utc = (day: string) => new Date(`${day}T12:00:00Z`);

type GameDays = { nhl: string[]; magnus: string[] };
// Jours de match de la saison, gardés le temps de la visite.
let known: GameDays | null = null;

function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 15)).toISOString().slice(0, 7);
}

// Aller à n'importe quel soir de la saison : les soirs de match sont en
// clair, avec les points qu'on y a marqués.
export default function CalendarSheet({
  day,
  today,
  choice,
  dayStats,
  onPick,
  onClose,
}: {
  day: string;
  today: string;
  choice: CompetitionChoice;
  dayStats: Record<string, DayStat>;
  onPick: (day: string) => void;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [gameDays, setGameDays] = useState(known);

  useEffect(() => {
    if (known) return;
    let cancelled = false;
    fetch("/api/game-days")
      .then((res) => (res.ok ? (res.json() as Promise<GameDays>) : null))
      .then((data) => {
        if (!data) return;
        known = data;
        if (!cancelled) setGameDays(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const days = gameDays && [
    ...(choice === "magnus" ? [] : gameDays.nhl),
    ...(choice === "nhl" ? [] : gameDays.magnus),
  ];
  const withGames = days && new Set(days);
  const first = days?.reduce((a, b) => (a < b ? a : b), day).slice(0, 7);
  const last = days?.reduce((a, b) => (a > b ? a : b), day).slice(0, 7);

  const start = `${month}-01`;
  const lead = (utc(start).getUTCDay() + 6) % 7;
  const cells: string[] = [];
  for (let d = start; d.startsWith(month); d = addDays(d, 1)) cells.push(d);
  const label = MONTH.format(utc(start));

  const arrow = (by: 1 | -1, off: boolean) => (
    <button
      type="button"
      aria-label={by > 0 ? "Mois suivant" : "Mois précédent"}
      disabled={off}
      onClick={() => setMonth(shiftMonth(month, by))}
      className="grid h-11 w-11 place-items-center disabled:opacity-30"
    >
      {by > 0 ? (
        <ChevronRight size={24} strokeWidth={2.4} aria-hidden="true" />
      ) : (
        <ChevronLeft size={24} strokeWidth={2.4} aria-hidden="true" />
      )}
    </button>
  );

  return (
    <BottomSheet title="Choisis un soir" onClose={onClose}>
      <div className="mt-1 flex items-center justify-between">
        {arrow(-1, first !== undefined && month <= first)}
        <span aria-live="polite" className="font-title text-lg first-letter:uppercase">
          {label.charAt(0).toUpperCase() + label.slice(1)}
        </span>
        {arrow(1, last !== undefined && month >= last)}
      </div>
      <div aria-hidden="true" className="mt-1 grid grid-cols-7 text-center text-sm text-mute">
        {["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((d) => (
          <span key={d} className="leading-6">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((d, i) => {
          const stat = dayStats[d];
          const active = d === day;
          const empty = withGames !== null && !withGames.has(d) && !stat;
          return (
            <button
              key={d}
              type="button"
              aria-label={`${FULL_DAY.format(utc(d))}${empty ? ", pas de match" : ""}${
                stat?.graded ? `, ${stat.points} points` : stat ? ", pronos faits" : ""
              }`}
              aria-current={active ? "date" : undefined}
              onClick={() => {
                void hapticTap();
                onPick(d);
              }}
              className={`tap mx-auto flex h-[50px] w-full max-w-[50px] flex-col items-center justify-center rounded-[14px] ${
                active ? "" : empty ? "text-[#8b919c]" : "text-ink"
              }`}
              style={{
                gridColumnStart: i === 0 ? lead + 1 : undefined,
                ...(active
                  ? {
                      background: "linear-gradient(180deg, oklch(75% 0.15 235), oklch(68.5% 0.169 237.3) 60%)",
                      color: "#05070a",
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.5), 0 2px 0 oklch(47% 0.13 240)",
                    }
                  : d === today
                    ? { boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.4)" }
                    : undefined),
              }}
            >
              <span className={`text-[17px] leading-5 ${empty ? "" : "font-semibold"}`}>{Number(d.slice(8))}</span>
              {stat?.graded ? (
                <span className={`text-sm leading-4 ${active ? "" : stat.exact > 0 ? "text-gold" : "text-soft"}`}>
                  {stat.points > 0 ? `+${stat.points}` : "0"}
                </span>
              ) : stat ? (
                <span aria-hidden="true" className="my-[5px] h-1.5 w-1.5 rounded-full bg-current" />
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-[15px] leading-5 text-mute">
        Sous chaque soir, les points que tu as marqués. En or, les soirs avec un score exact.
      </p>
    </BottomSheet>
  );
}
