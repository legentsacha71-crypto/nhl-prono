"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Target } from "lucide-react";
import { formatPoints } from "@/lib/formatPoints";
import type { Night } from "@/lib/profile";

// Mes points nuit par nuit, une barre par nuit. On glisse le doigt dessus
// pour lire chaque nuit ; à l'ouverture, ma meilleure.

const HEIGHT = 138;
const TALLEST = 118;
// Place de la graduation, à gauche des barres.
const GUTTER = 34;
const STEPS = [20, 50, 100, 200, 500, 1000, 2000, 5000];

const DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const SHORT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const at = (day: string) => new Date(`${day}T12:00:00Z`);

function valueOf({ points }: Night): string {
  if (points === null) return "Aucun prono";
  return points > 0 ? `+${formatPoints(points)} pts` : "0 pt";
}

const exactOf = ({ exact }: Night) => (exact > 1 ? `${exact} scores exacts` : "score exact");

export default function Nights({ nights }: { nights: Night[] }) {
  const best = Math.max(...nights.map((n) => n.points ?? 0));
  const [picked, setPicked] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const index = picked ?? (best > 0 ? nights.findIndex((n) => n.points === best) : nights.length - 1);
  const night = nights[index];
  const step = STEPS.findLast((s) => s <= best * 0.75);
  const scale = best > 0 ? TALLEST / best : 0;

  function choose(e: PointerEvent) {
    const box = plot.current?.getBoundingClientRect();
    if (!box) return;
    const i = Math.floor(((e.clientX - box.left) / box.width) * nights.length);
    setPicked(Math.max(0, Math.min(nights.length - 1, i)));
  }

  function onKeyDown(e: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setPicked(Math.max(0, Math.min(nights.length - 1, index + move)));
  }

  return (
    <div className="mx-4">
      <p className="font-poster text-[25px] leading-[31px]">{valueOf(night)}</p>
      <p className="flex items-center gap-2.5 text-base leading-6 text-soft">
        {DAY.format(at(night.day))}
        {night.exact > 0 && (
          <span className="flex items-center gap-1 font-semibold text-gold">
            <Target size={16} strokeWidth={2.3} aria-hidden="true" />
            {exactOf(night)}
          </span>
        )}
      </p>

      <div className="relative mt-2" style={{ height: HEIGHT, paddingLeft: GUTTER }}>
        {step !== undefined && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 h-px bg-line"
            style={{ bottom: Math.round(step * scale) }}
          >
            <span className="absolute left-0 top-[-20px] text-sm leading-[18px] text-mute">{formatPoints(step)}</span>
          </span>
        )}
        <div
          ref={plot}
          role="slider"
          tabIndex={0}
          aria-label="Points nuit par nuit"
          aria-valuemin={1}
          aria-valuemax={nights.length}
          aria-valuenow={index + 1}
          aria-valuetext={`${DAY.format(at(night.day))}, ${valueOf(night)}${night.exact > 0 ? `, ${exactOf(night)}` : ""}`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            choose(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0) choose(e);
          }}
          onKeyDown={onKeyDown}
          className="relative grid h-full cursor-pointer items-end border-b border-white/20"
          style={{ gridTemplateColumns: `repeat(${nights.length}, minmax(0, 1fr))`, touchAction: "pan-y" }}
        >
          {nights.map((n, i) => {
            const on = i === index;
            const gold = n.exact > 0;
            return (
              <span
                key={n.day}
                className="flex h-full items-end justify-center"
                // La nuit lue, même vide, se repère à sa colonne.
                style={{ background: on ? "linear-gradient(0deg, rgba(255,255,255,0.09), transparent)" : undefined }}
              >
                {n.points !== null && (
                  <span
                    className="block w-2 max-w-[78%] rounded-t"
                    style={{
                      height: n.points > 0 ? Math.max(4, Math.round(n.points * scale)) : 2,
                      background: gold
                        ? "linear-gradient(180deg, #ffe39a, #ffc94a 30%, #b98313)"
                        : "linear-gradient(180deg, #ffffff, #aebcd2 30%, #66758f)",
                      opacity: on ? 1 : 0.72,
                      boxShadow: on
                        ? `0 0 18px ${gold ? "rgba(255,201,74,0.75)" : "rgba(214,228,255,0.7)"}`
                        : undefined,
                    }}
                  />
                )}
              </span>
            );
          })}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="mt-1.5 flex justify-between text-sm leading-[18px] text-mute"
        style={{ paddingLeft: GUTTER }}
      >
        <span>{SHORT.format(at(nights[0].day))}</span>
        <span>{SHORT.format(at(nights[Math.floor(nights.length / 2)].day))}</span>
        <span>{SHORT.format(at(nights[nights.length - 1].day))}</span>
      </div>
      {nights.some((n) => n.exact > 0) && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[15px] leading-5 text-mute">
          <span aria-hidden="true" className="h-3.5 w-2 rounded-t bg-gold" />
          Une nuit avec un score exact
        </p>
      )}
    </div>
  );
}
