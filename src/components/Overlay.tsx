"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBackCloses } from "@/lib/useBackCloses";

// Plein écran par-dessus toute l'appli, barres comprises (stories). Rendu
// dans <body> pour ne dépendre d'aucun parent ; ne s'ouvre qu'après un appui,
// donc jamais côté serveur.
export default function Overlay({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useBackCloses(onClose);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div
      ref={root}
      tabIndex={-1}
      className="fixed inset-0 z-[60] bg-night outline-none"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      {children}
    </div>,
    document.body,
  );
}
