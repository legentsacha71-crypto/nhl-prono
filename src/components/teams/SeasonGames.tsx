"use client";

import { useState } from "react";
import MatchRow, { RowScore } from "@/components/match/MatchRow";
import PendingLink from "@/components/PendingLink";
import { matchDayKey } from "@/lib/gameDates";
import type { League } from "@/lib/matchDayTypes";
import { teamShortName } from "@/lib/teamNames";
import type { FormGame } from "@/lib/teamFormTypes";

const FIRST = 8;

const DATE = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

// Les matchs d'une équipe cette saison, du plus récent au plus ancien, avec
// les mêmes lignes que dans Matchs. Toucher un match ouvre son soir.
export default function SeasonGames({ league, abbrev, games }: { league: League; abbrev: string; games: FormGame[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? games : games.slice(0, FIRST);

  return (
    <section className="mt-9">
      <h2 className="font-poster px-4 text-[21px] leading-[26px]">Ses matchs</h2>
      <ul className="mt-3 space-y-2.5 px-3">
        {shown.map((game) => {
          const [home, away] = game.home ? [abbrev, game.opponent] : [game.opponent, abbrev];
          const score = game.home
            ? ([game.teamScore, game.opponentScore] as const)
            : ([game.opponentScore, game.teamScore] as const);
          const names = [teamShortName(league, home), teamShortName(league, away)];
          const day = matchDayKey(game.startTimeUTC);
          const date = DATE.format(new Date(`${day}T12:00:00Z`));
          const extra = game.decidedIn !== "REG";
          const tie = Math.min(...score);
          const won = game.home ? "home" : "away";
          return (
            <li key={game.startTimeUTC}>
              <PendingLink
                href={`/matches?jour=${day}`}
                prefetch={false}
                aria-label={`${names[0]} contre ${names[1]}, ${score[0]} à ${score[1]}, ${date}\u00a0: voir ce soir-là`}
                className="tap block"
              >
                <MatchRow
                  league={league}
                  home={{ abbrev: home, name: names[0] }}
                  away={{ abbrev: away, name: names[1] }}
                  outcome={game.result === "D" ? "draw" : game.result === "W" ? won : won === "home" ? "away" : "home"}
                  homeNote={extra ? `${tie}-${tie} à 60 min` : undefined}
                  awayNote={extra ? (game.decidedIn === "SO" ? "tirs au but" : "prolongation") : undefined}
                  lazy
                >
                  <RowScore score={score} gain={null} note={date} />
                </MatchRow>
              </PendingLink>
            </li>
          );
        })}
      </ul>
      {!all && games.length > FIRST && (
        <div className="px-3 pt-4">
          <button type="button" onClick={() => setAll(true)} className="btn-soft tap w-full">
            Voir ses {games.length} matchs
          </button>
        </div>
      )}
    </section>
  );
}
