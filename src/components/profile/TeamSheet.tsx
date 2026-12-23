"use client";

import { useState } from "react";
import BottomSheet from "@/components/BottomSheet";
import Segments from "@/components/Segments";
import Crest from "@/components/relief/Crest";
import { encodeFavoriteTeam } from "@/lib/favoriteTeam";
import { favoriteOf, teamLight } from "@/lib/light";
import { SELECTABLE_MAGNUS_TEAMS } from "@/lib/magnusTeams";
import type { League } from "@/lib/matchDayTypes";
import { NHL_TEAMS } from "@/lib/nhlTeams";
import { teamShortName } from "@/lib/teamNames";

const LEAGUES = [
  { key: "nhl", label: "NHL" },
  { key: "magnus", label: "Magnus" },
] as const satisfies readonly { key: League; label: string }[];

const byName = (league: League, teams: readonly { abbrev: string }[]) =>
  teams
    .map(({ abbrev }) => ({ abbrev, name: teamShortName(league, abbrev) }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

const TEAMS: Record<League, { abbrev: string; name: string }[]> = {
  nhl: byName("nhl", NHL_TEAMS),
  magnus: byName("magnus", SELECTABLE_MAGNUS_TEAMS),
};

// Choisir son équipe préférée : sa lumière éclaire le profil et le palet du
// joueur partout dans l'appli.
export default function TeamSheet({
  current,
  onChoose,
  onClose,
}: {
  // « MTL », « magnus:GRE », ou null.
  current: string | null;
  onChoose: (team: string) => void;
  onClose: () => void;
}) {
  const [league, setLeague] = useState<League>(favoriteOf(current)?.league ?? "nhl");
  return (
    <BottomSheet title="Ton équipe" onClose={onClose}>
      <Segments label="Championnat" options={LEAGUES} value={league} onChange={setLeague} className="mt-1" />
      {/* Même hauteur pour les deux championnats : la feuille ne saute pas. */}
      <ul className="mt-3 grid h-[52dvh] grid-cols-4 content-start gap-1.5 overflow-y-auto overscroll-contain pb-2">
        {TEAMS[league].map(({ abbrev, name }) => {
          const id = encodeFavoriteTeam(league, abbrev);
          const on = id === current;
          const light = teamLight(league, abbrev);
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onChoose(id)}
                className="tap flex w-full flex-col items-center rounded-2xl px-0.5 pb-2 pt-1"
                style={
                  on
                    ? {
                        background: `radial-gradient(90% 70% at 50% 30%, ${light[1]}, ${light[2]} 90%)`,
                        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.3), 0 2px 0 #020304",
                      }
                    : undefined
                }
              >
                <Crest abbrev={abbrev} side="home" size={64} lazy />
                <span className="line-clamp-tight text-center text-sm font-semibold leading-[17px]">
                  {name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}
