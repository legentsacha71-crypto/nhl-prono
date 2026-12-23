"use client";

import { useEffect, useRef } from "react";

// Bouton retour d'Android : ferme la fenêtre ouverte (stories, feuille du
// bas) au lieu de quitter la page. Chaque fenêtre ajoute une étape à
// l'historique ; la refermer autrement retire cette étape.

const depthNow = () => Number((window.history.state as { overlay?: number } | null)?.overlay ?? 0);

export function useBackCloses(onClose: (() => void) | undefined) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!close.current) return;
    let depth = 0;
    // La page dessous n'a pas bougé : en revenant une étape en arrière, le
    // navigateur la remet parfois où elle était à un chargement précédent.
    const top = window.scrollY;
    const stay = () => requestAnimationFrame(() => window.scrollTo({ top, behavior: "instant" }));
    const timer = setTimeout(() => {
      depth = depthNow() + 1;
      window.history.pushState({ overlay: depth }, "");
    }, 0);
    const onPop = () => {
      if (depth === 0 || depthNow() >= depth) return;
      depth = 0;
      stay();
      close.current?.();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", onPop);
      if (depth > 0 && depthNow() === depth) {
        window.addEventListener("popstate", stay, { once: true });
        window.history.back();
      }
    };
  }, []);
}
