"use client";

import { useRef, type PointerEvent } from "react";
import Poster, { posterLabel } from "./Poster";
import type { MatchRowData } from "@/components/match/useMatchViews";
import { matchLight } from "@/lib/light";
import { hapticTap } from "@/lib/native";

// Les affiches de la nuit, en carrousel : celle du milieu est en pleine
// lumière, ses voisines tournées vers elle dans l'ombre. On les fait défiler
// du doigt, et à partir de trois elles tournent en rond.

const SWIPE_PX = 44;
// Un geste vif suffit, même court.
const FLICK_PX = 18;
const FLICK_MS = 220;
// Distance du doigt qui fait avancer d'une affiche.
const STEP_PX = 230;

export default function Posters({
  rows,
  index,
  today,
  onMove,
  onOpen,
}: {
  rows: MatchRowData[];
  index: number;
  today: string;
  onMove: (index: number) => void;
  // Affiche du milieu touchée.
  onOpen: (index: number) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; at: number; moved: boolean } | null>(null);
  // Vrai juste après un glissement : le relâchement ne doit rien toucher.
  const swiped = useRef(false);
  const n = rows.length;
  const loops = n > 2;

  // Position d'une affiche par rapport à celle du milieu.
  const offset = (k: number) => {
    const d = k - index;
    if (!loops) return d;
    return d > n / 2 ? d - n : d < -n / 2 ? d + n : d;
  };
  const step = (by: number) => {
    const next = loops ? (index + by + n) % n : Math.min(n - 1, Math.max(0, index + by));
    if (next !== index) {
      void hapticTap();
      onMove(next);
    }
  };

  function onPointerDown(e: PointerEvent) {
    drag.current = { x: e.clientX, at: e.timeStamp, moved: false };
    swiped.current = false;
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || n < 2) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 9) return;
      d.moved = true;
      swiped.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.drag = "true";
    }
    // Au bord, les affiches résistent.
    const edge = !loops && ((index === 0 && dx > 0) || (index === n - 1 && dx < 0));
    e.currentTarget.style.setProperty("--d", String((edge ? dx / 3 : dx) / STEP_PX));
  }
  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    const dx = e.clientX - d.x;
    delete e.currentTarget.dataset.drag;
    e.currentTarget.style.setProperty("--d", "0");
    const far = Math.abs(dx) > SWIPE_PX || (Math.abs(dx) > FLICK_PX && e.timeStamp - d.at < FLICK_MS);
    if (far && e.type !== "pointercancel") step(-Math.sign(dx));
    setTimeout(() => {
      swiped.current = false;
    }, 60);
  }

  const { item, view } = rows[index];
  const lights = matchLight(item.league, item.game.homeTeam.abbrev, item.game.awayTeam.abbrev);
  const glow = `linear-gradient(90deg, ${lights[0][view.outcome === "away" ? 3 : 1]} 20%, ${
    lights[1][view.outcome === "home" ? 3 : 1]
  } 80%)`;

  return (
    <div
      ref={stage}
      role="group"
      aria-roledescription="carrousel"
      aria-label={n > 1 ? `Match ${index + 1} sur ${n}` : "Match"}
      className="posters touch-pan-y select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
    >
      <div className="posters-stage">
        <span
          aria-hidden="true"
          className="glow absolute -bottom-3.5 left-[calc(50%-154px)] h-[150px] w-[308px] rounded-[50%] opacity-[0.62] blur-[38px]"
          style={{ background: glow }}
        />
        {rows.map((row, k) => {
          const d = offset(k);
          const away = Math.abs(d);
          if (away > 2) return null;
          return (
            <button
              key={row.item.game.id}
              type="button"
              tabIndex={d === 0 ? 0 : -1}
              aria-hidden={d !== 0}
              aria-label={posterLabel(row, today)}
              onClick={() => {
                if (swiped.current) return;
                if (d === 0) onOpen(k);
                else step(d);
              }}
              className="poster absolute left-[calc(50%-136px)] top-0 h-[392px] w-[272px] text-left"
              style={{
                zIndex: 10 - away,
                opacity: away > 1 ? 0 : 1,
                filter: away ? "brightness(0.46)" : undefined,
                pointerEvents: away > 1 ? "none" : undefined,
                transform: `translateX(calc((${d} + var(--d, 0)) * 212px)) translateZ(${away * -120}px) rotateY(calc((${d} + var(--d, 0)) * -34deg))`,
              }}
            >
              <Poster row={row} today={today} />
            </button>
          );
        })}
      </div>
      {n > 1 && (
        <span className="sr-only">
          <button type="button" onClick={() => step(-1)}>
            Match précédent
          </button>
          <button type="button" onClick={() => step(1)}>
            Match suivant
          </button>
        </span>
      )}
    </div>
  );
}
