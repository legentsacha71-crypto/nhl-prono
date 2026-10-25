"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { addDays } from "@/lib/gameDates";
import { hapticTap } from "@/lib/native";
import type { DayStat } from "@/lib/matchDayTypes";
import { useMatchDay } from "@/components/MatchDayProvider";

// Bandeau des jours en haut de la page Matchs, façon Flashscore : il défile
// horizontalement sur toute la saison, centré sur le jour affiché. Sous
// chaque jour joué, les points gagnés (en or s'il y a eu un score exact),
// ou un point tant que les pronos ne sont pas notés. Les jours sans aucun
// match (NHL ni Magnus) sont grisés une fois les jours de match chargés.

const WEEKDAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });
const DAY_MONTH = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

function labels(dayKey: string, today: string): { top: string; bottom: string } {
  const date = new Date(`${dayKey}T12:00:00Z`);
  const bottom = DAY_MONTH.format(date).replace(".", "");
  if (dayKey === today) return { top: "Aujourd'hui", bottom };
  if (dayKey === addDays(today, -1)) return { top: "Hier", bottom };
  if (dayKey === addDays(today, 1)) return { top: "Demain", bottom };
  return { top: WEEKDAY.format(date).replace(".", ""), bottom };
}

function range(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

function DayMark({ stat, active }: { stat: DayStat | undefined; active: boolean }) {
  if (stat && stat.graded > 0) {
    const color = active
      ? "text-neutral-950"
      : stat.exact > 0
        ? "text-amber-300"
        : stat.points > 0
          ? "text-emerald-400"
          : "text-neutral-500";
    return (
      <span className={`font-display text-[10px] leading-tight ${color}`}>
        {stat.points > 0 ? `+${stat.points}` : "0"}
        {stat.exact > 0 && " 🎯"}
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`my-[3px] h-1 w-1 rounded-full ${stat ? (active ? "bg-neutral-950" : "bg-sky-400") : "bg-transparent"}`}
    />
  );
}

export default function DayStrip({ dayStats }: { dayStats: Record<string, DayStat> }) {
  const { today, day, select } = useMatchDay();
  const [gameDays, setGameDays] = useState<Set<string> | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/game-days")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { nhl: string[]; magnus: string[] } | null) => {
        if (!cancelled && data) setGameDays(new Set([...data.nhl, ...data.magnus]));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Toute la saison une fois connue, deux semaines autour d'aujourd'hui avant.
  const days = useMemo(() => {
    const known = gameDays ? [...gameDays].sort() : [];
    const first = [known[0], addDays(today, -14), day].filter(Boolean).sort()[0]!;
    const last = [known[known.length - 1], addDays(today, 14), day].filter(Boolean).sort().reverse()[0]!;
    return range(first, last);
  }, [gameDays, today, day]);

  // Le jour choisi au centre du bandeau : en glissant quand on change de
  // jour, d'un coup à l'affichage et quand toute la saison arrive.
  const placedOn = useRef<string | null>(null);
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const chip = scroller?.querySelector<HTMLElement>(`[data-day="${day}"]`);
    if (!scroller || !chip) return;
    const left = chip.offsetLeft - scroller.clientWidth / 2 + chip.clientWidth / 2;
    const moved = placedOn.current !== null && placedOn.current !== day;
    scroller.scrollTo({ left, behavior: moved ? "smooth" : "auto" });
    placedOn.current = day;
  }, [day, days]);

  return (
    <div
      ref={scrollerRef}
      className="-mx-6 flex snap-x divide-x divide-neutral-800 overflow-x-auto border-y border-neutral-800 bg-neutral-900"
      style={{ scrollbarWidth: "none" }}
      role="tablist"
      aria-label="Jours de match"
    >
      {days.map((dayKey) => {
        const active = dayKey === day;
        const { top, bottom } = labels(dayKey, today);
        const empty = gameDays !== null && !gameDays.has(dayKey);
        return (
          <button
            key={dayKey}
            type="button"
            role="tab"
            aria-selected={active}
            data-day={dayKey}
            onClick={() => {
              if (active) return;
              void hapticTap();
              select(dayKey);
            }}
            className={`flex min-w-[3.5rem] shrink-0 snap-center flex-col items-center px-1.5 pb-0.5 pt-1 transition-colors ${
              active ? "bg-sky-500 text-neutral-950" : empty ? "text-neutral-600" : "text-neutral-200 active:bg-neutral-800"
            }`}
          >
            <span className={`text-[8px] font-semibold uppercase tracking-wide ${active ? "" : "opacity-70"}`}>
              {top}
            </span>
            <span className="font-display text-sm leading-tight">{bottom}</span>
            <DayMark stat={dayStats[dayKey]} active={active} />
          </button>
        );
      })}
    </div>
  );
}
