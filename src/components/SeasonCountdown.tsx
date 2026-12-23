"use client";

import { useSyncExternalStore } from "react";

// Hors saison : jours, heures et minutes avant la reprise en NHL. Rien côté
// serveur : l'heure y serait déjà décalée à l'affichage.
function subscribe(callback: () => void) {
  const timer = setInterval(callback, 30_000);
  return () => clearInterval(timer);
}

export default function SeasonCountdown({ targetDate }: { targetDate: string }) {
  const target = Date.parse(targetDate);
  const minutes = useSyncExternalStore(
    subscribe,
    () => Math.max(0, Math.floor((target - Date.now()) / 60_000)),
    () => null,
  );
  if (minutes === 0) return null;
  const units =
    minutes === null
      ? ["–", "–", "–"]
      : [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60), minutes % 60].map(String);

  return (
    <section className="mt-10 px-4">
      <h2 className="font-poster text-[21px] leading-[26px]">La NHL reprend dans</h2>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {["jours", "heures", "minutes"].map((unit, i) => (
          <span key={unit} className="well rounded-2xl py-3 text-center">
            <span className="score font-poster block text-[34px] leading-10">{units[i]}</span>
            <span className="block text-[15px] leading-5 text-mute">{unit}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
