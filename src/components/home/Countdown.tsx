"use client";

import { useSyncExternalStore } from "react";

// « dans 2 h 14 » jusqu'au coup d'envoi, mis à jour toutes les 30 s. Rien
// côté serveur : l'heure y serait déjà décalée à l'affichage.
function subscribe(callback: () => void) {
  const timer = setInterval(callback, 30_000);
  return () => clearInterval(timer);
}

function label(startMs: number): string {
  const minutes = Math.round((startMs - Date.now()) / 60_000);
  if (minutes <= 0) return "c'est parti !";
  if (minutes < 60) return `dans ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `dans ${hours} h ${String(minutes % 60).padStart(2, "0")}`;
  const days = Math.round(hours / 24);
  return `dans ${days} jour${days > 1 ? "s" : ""}`;
}

export default function Countdown({ start }: { start: string }) {
  const startMs = Date.parse(start);
  const text = useSyncExternalStore(
    subscribe,
    () => label(startMs),
    () => null,
  );
  return <>{text}</>;
}
