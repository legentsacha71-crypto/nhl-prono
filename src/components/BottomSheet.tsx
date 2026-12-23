"use client";

import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { fitText } from "@/lib/fitText";
import { useBackCloses } from "@/lib/useBackCloses";

// Feuille qui monte du bas de l'écran, façon appli native. Avec `onClose`,
// elle se ferme par la croix, en touchant le fond, en la tirant vers le bas
// ou avec le bouton retour ; sans, seulement par ses propres boutons
// (questions posées à l'ouverture). Rendue dans <body> : un parent déplacé
// par transform piégerait un élément `fixed`.
const CLOSE_DRAG_PX = 90;

export default function BottomSheet({
  title,
  label,
  hero,
  onClose,
  children,
}: {
  title?: string;
  // Nom de la feuille quand elle n'a pas de titre écrit.
  label?: string;
  // Affiche en haut de la feuille, à la place du titre (fiche d'un match).
  hero?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  useBackCloses(onClose);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Un champ de la feuille a déjà pris le focus (autoFocus) : on le garde.
    if (!sheet.current?.contains(opener)) sheet.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  function onPointerDown(e: PointerEvent) {
    drag.current = e.clientY;
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (drag.current === null || !sheet.current) return;
    const dy = Math.max(0, e.clientY - drag.current);
    if (dy > 6) e.currentTarget.setPointerCapture(e.pointerId);
    sheet.current.style.transition = "none";
    sheet.current.style.transform = `translateY(${dy}px)`;
  }
  function onPointerUp(e: PointerEvent) {
    const from = drag.current;
    drag.current = null;
    if (from === null || !sheet.current) return;
    if (e.clientY - from > CLOSE_DRAG_PX) {
      onClose?.();
      return;
    }
    sheet.current.style.transition = "transform 200ms ease-out";
    sheet.current.style.transform = "";
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose?.();
      }}
    >
      <div aria-hidden="true" onClick={onClose} className="veil absolute inset-0 bg-[rgba(3,4,6,0.74)]" />
      <div
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title ? undefined : label}
        aria-labelledby={title ? titleId : undefined}
        className="sheet relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] outline-none"
        style={{
          background: "linear-gradient(180deg, #20232a, #121419 70%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.24), 0 -24px 50px rgba(0,0,0,0.6)",
        }}
      >
        {onClose && (
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={`relative flex-none touch-none ${hero ? "" : "px-4 pt-2.5"}`}
          >
            {hero}
            <span
              aria-hidden="true"
              className={`block h-1 w-9 rounded-full bg-white/35 ${hero ? "absolute left-1/2 top-2.5 -translate-x-1/2" : "mx-auto"}`}
            />
            {hero && (
              <button
                type="button"
                aria-label="Fermer"
                onClick={onClose}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute right-1 top-1.5 grid h-11 w-11 place-items-center"
              >
                <X size={24} strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}
            {title && !hero && (
              <span className="flex items-start gap-3 pb-1 pt-2.5">
                <h2
                  id={titleId}
                  className="font-poster mt-1 min-w-0 flex-1 leading-[31px]"
                  // Sur une ligne, à côté de la croix, même sur 360 px de large.
                  style={fitText(title, 280, 25, 18)}
                >
                  {title}
                </h2>
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={onClose}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="-mr-2 -mt-1 grid h-11 w-11 flex-none place-items-center"
                >
                  <X size={24} strokeWidth={2.4} aria-hidden="true" />
                </button>
              </span>
            )}
          </div>
        )}
        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] ${
            onClose ? "pt-1" : "pt-7"
          }`}
        >
          {!onClose && title && (
            <h2 id={titleId} className="font-poster mb-1 leading-[31px]" style={fitText(title, 328, 25, 18)}>
              {title}
            </h2>
          )}
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
