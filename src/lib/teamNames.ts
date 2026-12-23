import type { League } from "./matchDayTypes";
import { getTeamName } from "./nhlTeams";
import { getMagnusTeamName } from "./magnusTeams";

const TWO_WORD_NICKNAMES = ["Blue Jackets", "Red Wings", "Maple Leafs", "Golden Knights"];

// « Boston Bruins » → « Bruins ».
export function shortNhlName(name: string): string {
  return TWO_WORD_NICKNAMES.find((nickname) => name.endsWith(nickname)) ?? name.split(" ").pop() ?? name;
}

// Nom court d'une équipe : le surnom en NHL, la ville en Ligue Magnus.
export function teamShortName(league: League, abbrev: string, name?: string): string {
  if (league === "magnus") {
    const known = getMagnusTeamName(abbrev);
    return known === abbrev ? (name ?? abbrev) : known;
  }
  return shortNhlName(name ?? getTeamName(abbrev));
}
