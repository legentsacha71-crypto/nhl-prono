"use client";

import { useSyncExternalStore } from "react";
import Segments from "@/components/Segments";
import { getChoice, setChoice, subscribeChoice, type CompetitionChoice } from "@/lib/competitionChoice";

const OPTIONS: { key: CompetitionChoice; label: string }[] = [
  { key: "tout", label: "Tout" },
  { key: "nhl", label: "NHL" },
  { key: "magnus", label: "Magnus" },
];

// Championnat choisi par le joueur ; `initial` : celui lu par le serveur dans
// le cookie, pour le premier affichage.
export function useCompetition(initial: CompetitionChoice): CompetitionChoice {
  return useSyncExternalStore(subscribeChoice, getChoice, () => initial);
}

// Tout, NHL ou Magnus : choisi une fois, retenu partout.
export default function CompetitionSwitch({
  initial,
  onChange,
  className = "",
}: {
  initial: CompetitionChoice;
  // Appelé juste avant le changement (classements : retenir où est chacun).
  onChange?: () => void;
  className?: string;
}) {
  return (
    <Segments
      label="Championnat"
      options={OPTIONS}
      value={useCompetition(initial)}
      onChange={(choice) => {
        onChange?.();
        setChoice(choice);
      }}
      className={`mx-3 ${className}`}
    />
  );
}
