"use client";

import { useEffect, useState } from "react";
import RollingNumber, { rollDuration } from "@/components/RollingNumber";
import { hapticSuccess } from "@/lib/native";
import { announceRoll } from "@/lib/pointsRoll";

// Points de la nuit, en rouleaux de machine à sous (RollingNumber). Ils ne
// tournent que quand le joueur a gagné des points depuis la dernière fois
// qu'il les a vus sur ce téléphone : à l'ouverture de l'appli, ou quand ils
// arrivent pendant qu'il est sur l'accueil. Sinon, ils restent fixes. Si le
// gain contient un score exact (`exactCount` a augmenté), l'animation finit
// sur une vibration de victoire.

// Le temps de voir la page avant que ça tourne.
const DELAY_MS = 350;

type Roll = { value: number; from: number; play: boolean; exact: boolean };

function seenKey(id: string) {
  return `lnh-points-vus:${id}`;
}
function exactKey(id: string) {
  return `lnh-exacts-vus:${id}`;
}

function rollTo(value: number, from: number, exact = false): Roll {
  const play = value > from;
  return { value, from, play, exact: play && exact };
}

function firstRoll(id: string, value: number, exactCount: number): Roll {
  if (typeof window === "undefined") return rollTo(value, value);
  try {
    // Jamais vus sur ce téléphone : ils partent de zéro.
    const stored = Number(localStorage.getItem(seenKey(id)) ?? 0);
    return rollTo(value, stored, exactCount > Number(localStorage.getItem(exactKey(id)) ?? 0));
  } catch {
    return rollTo(value, value);
  }
}

export default function PointsCounter({
  id,
  value,
  exactCount = 0,
  className,
}: {
  // Distingue les compteurs (une nuit, un joueur).
  id: string;
  value: number;
  // Nombre de scores exacts dans ces points.
  exactCount?: number;
  className?: string;
}) {
  const [roll, setRoll] = useState<Roll>(() => firstRoll(id, value, exactCount));
  const [exactSeen, setExactSeen] = useState(exactCount);

  // Nouveaux points pendant que l'accueil est affiché (page rafraîchie).
  if (roll.value !== value) {
    setRoll(rollTo(value, roll.value, exactCount > exactSeen));
    setExactSeen(exactCount);
  }

  useEffect(() => {
    try {
      localStorage.setItem(seenKey(id), String(value));
      localStorage.setItem(exactKey(id), String(exactCount));
    } catch {
      // Stockage indisponible : les points s'affichent sans animation.
    }
  }, [id, value, exactCount]);

  // Fin de l'animation : prévient l'alerte du haut, et vibration de victoire
  // pour un score exact.
  const total = roll.play ? DELAY_MS + rollDuration(roll.value, roll.from) : 0;
  useEffect(() => {
    if (total === 0) return;
    announceRoll(total);
    if (!roll.exact) return;
    const timer = setTimeout(() => void hapticSuccess(), total);
    return () => clearTimeout(timer);
  }, [total, roll.exact, roll.value]);

  return (
    <RollingNumber
      value={roll.value}
      from={roll.from}
      play={roll.play}
      tick={roll.play && !roll.exact}
      delay={roll.play ? DELAY_MS : 0}
      className={className}
    />
  );
}
