"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addDays } from "@/lib/gameDates";
import { hapticTap } from "@/lib/native";

// Bandeau des jours en haut de la page Matchs, façon Flashscore : il défile
// horizontalement sur toute la saison, centré sur le jour affiché. Un point
// sous les jours où le joueur a pronostiqué ; les jours sans aucun match
// (NHL ni Magnus) sont grisés une fois les jours de match chargés.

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

export default function DayStrip({
  selected,
  today,
  predictedDays,
}: {
  selected: string;
  today: string;
  predictedDays: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState(selected);
  const [gameDays, setGameDays] = useState<Set<string> | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const predicted = useMemo(() => new Set(predictedDays), [predictedDays]);

  // Jour affiché par le serveur (retour arrière, lien…) : on le suit.
  const [lastSelected, setLastSelected] = useState(selected);
  if (lastSelected !== selected) {
    setLastSelected(selected);
    setTarget(selected);
  }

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
    const first = [known[0], addDays(today, -14), selected].filter(Boolean).sort()[0]!;
    const last = [known[known.length - 1], addDays(today, 14), selected].filter(Boolean).sort().reverse()[0]!;
    return range(first, last);
  }, [gameDays, today, selected]);

  // Le jour choisi au centre du bandeau : en glissant quand on change de
  // jour, d'un coup à l'affichage et quand toute la saison arrive.
  const placedOn = useRef<string | null>(null);
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const chip = scroller?.querySelector<HTMLElement>(`[data-day="${target}"]`);
    if (!scroller || !chip) return;
    const left = chip.offsetLeft - scroller.clientWidth / 2 + chip.clientWidth / 2;
    const moved = placedOn.current !== null && placedOn.current !== target;
    scroller.scrollTo({ left, behavior: moved ? "smooth" : "auto" });
    placedOn.current = target;
  }, [target, days]);

  function choose(dayKey: string) {
    if (dayKey === target) return;
    void hapticTap();
    setTarget(dayKey);
    startTransition(() => {
      router.replace(dayKey === today ? "/matches" : `/matches?jour=${dayKey}`, { scroll: false });
    });
  }

  return (
    <div
      ref={scrollerRef}
      className="-mx-6 flex snap-x gap-1.5 overflow-x-auto px-6 py-1"
      style={{ scrollbarWidth: "none" }}
      role="tablist"
      aria-label="Jours de match"
    >
      {days.map((dayKey) => {
        const active = dayKey === target;
        const { top, bottom } = labels(dayKey, today);
        const empty = gameDays !== null && !gameDays.has(dayKey);
        return (
          <button
            key={dayKey}
            type="button"
            role="tab"
            aria-selected={active}
            data-day={dayKey}
            onClick={() => choose(dayKey)}
            className={`relative flex min-w-[4.25rem] shrink-0 snap-center flex-col items-center rounded-xl px-2 py-1.5 transition-colors ${
              active
                ? "bg-sky-500 text-neutral-950 shadow-md shadow-sky-950/40"
                : empty
                  ? "text-neutral-600"
                  : "bg-neutral-900 text-neutral-200 active:bg-neutral-800"
            } ${active && pending ? "animate-pulse" : ""}`}
          >
            <span className={`text-[10px] font-semibold uppercase tracking-wide ${active ? "" : "opacity-70"}`}>
              {top}
            </span>
            <span className="font-display text-base leading-tight">{bottom}</span>
            <span
              aria-hidden="true"
              className={`mt-0.5 h-1 w-1 rounded-full ${
                predicted.has(dayKey) ? (active ? "bg-neutral-950" : "bg-sky-400") : "bg-transparent"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
