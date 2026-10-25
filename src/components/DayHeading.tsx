"use client";

import { useMatchDay } from "@/components/MatchDayProvider";
import { dayTitle } from "@/lib/matchDayTypes";

// Date du jour affiché sous le titre de la page Matchs, quand ce n'est pas
// aujourd'hui (« Dimanche 25 octobre »).
export default function DayHeading() {
  const { day, today } = useMatchDay();
  if (day === today) return null;
  return <p className="mt-2 text-xs font-medium text-sky-300 first-letter:uppercase">{dayTitle(day)}</p>;
}
