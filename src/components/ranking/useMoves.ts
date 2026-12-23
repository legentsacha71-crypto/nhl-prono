"use client";

import { useLayoutEffect, useRef } from "react";

export const RISE = "cubic-bezier(0.2, 0.85, 0.25, 1)";

export function prefersStill(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Un classement qu'on trie autrement : chaque ligne glisse depuis son ancienne
// place. `ids` : les lignes affichées, dans l'ordre ; `height` : la hauteur
// d'une ligne. Rend la référence à poser sur la liste, dont chaque <li> porte
// data-id.
export function useMoves(ids: readonly string[], height: number) {
  const list = useRef<HTMLOListElement>(null);
  const before = useRef<readonly string[] | null>(null);

  useLayoutEffect(() => {
    const old = before.current;
    before.current = ids;
    if (!old || !list.current || prefersStill()) return;
    const was = new Map(old.map((id, i) => [id, i]));
    const rows = list.current.querySelectorAll<HTMLElement>("li[data-id]");
    rows.forEach((row, i) => {
      const from = was.get(row.dataset.id ?? "");
      if (from === undefined || from === i) return;
      const shift = Math.max(-500, Math.min(500, (from - i) * height));
      row.firstElementChild?.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], {
        duration: 500,
        easing: RISE,
      });
    });
  }, [ids, height]);

  return list;
}
