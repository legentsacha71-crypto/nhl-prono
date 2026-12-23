"use client";

import CompetitionSwitch, { useCompetition } from "@/components/CompetitionSwitch";
import PendingLink from "@/components/PendingLink";
import Crest from "@/components/relief/Crest";
import type { CompetitionChoice } from "@/lib/competitionChoice";
import { myRowLight, teamLight } from "@/lib/light";
import type { League } from "@/lib/matchDayTypes";

export type LiveScore = { mine: number | null; theirs: number | null };

export type TeamTable = {
  league: League;
  title: string;
  rows: {
    rank: number;
    // Qualifiée pour les séries à ce jour.
    qualified: boolean;
    abbrev: string;
    name: string;
    played: number;
    points: number;
  }[];
};

const COLUMNS = "grid grid-cols-[24px_44px_minmax(0,1fr)_54px_50px] items-center";

// Le classement des équipes : celles qui iraient en séries sont en couleur,
// les autres éteintes. L'équipe préférée du joueur est éclairée, et son
// tableau passe en premier.
export default function TeamTables({
  choice: initialChoice,
  tables,
  favorite,
  live,
}: {
  choice: CompetitionChoice;
  tables: TeamTable[];
  favorite: { league: League; abbrev: string } | null;
  // Scores en cours, par « ligue:sigle ».
  live: Record<string, LiveScore>;
}) {
  const choice = useCompetition(initialChoice);
  const isMine = (league: League, abbrev: string) => favorite?.league === league && favorite.abbrev === abbrev;
  const shown = tables
    .filter((t) => (choice === "tout" || t.league === choice) && t.rows.length > 0)
    .map((t) => ({ ...t, mine: t.rows.some((r) => isMine(t.league, r.abbrev)) }))
    .sort((a, b) => Number(b.mine) - Number(a.mine));

  return (
    <>
      <CompetitionSwitch initial={initialChoice} />
      {shown.length === 0 ? (
        <p className="px-6 pt-14 text-center text-[17px] leading-[23px] text-soft">
          Le classement n’est pas disponible pour le moment. Réessaie dans quelques minutes.
        </p>
      ) : (
        <p className="mx-4 mb-0.5 mt-3.5 text-balance text-[15px] leading-5 text-mute">
          En couleur, les équipes qualifiées pour les séries à ce jour.
        </p>
      )}
      {shown.map((table) => (
        <section key={`${table.league}-${table.title}`} className="pb-4">
          <div
            className="sticky top-[var(--bar-top)] z-10 grid h-[46px] grid-cols-[minmax(0,1fr)_54px_50px] items-center px-4"
            style={{ background: "linear-gradient(180deg, #07080a 78%, rgba(7,8,10,0))" }}
          >
            <h2 className="font-title text-[17px]">{table.title}</h2>
            <span aria-hidden="true" className="text-right text-[15px] text-mute">
              Joués
            </span>
            <span aria-hidden="true" className="text-right text-[15px] text-mute">
              Points
            </span>
          </div>
          <ol>
            {table.rows.map((row) => {
              const mine = isMine(table.league, row.abbrev);
              const score = live[`${table.league}:${row.abbrev}`];
              const ink = row.qualified || mine ? "text-ink" : "text-mute";
              return (
                <li key={row.abbrev}>
                  <PendingLink
                    href={`/matches/equipe/${table.league}/${row.abbrev}`}
                    prefetch={false}
                    aria-label={`${row.rank}. ${row.name}, ${row.points} points en ${row.played} matchs${row.qualified ? ", qualifiée à ce jour" : ""}${score ? ", joue en ce moment" : ""}`}
                    className={`mx-2 h-12 rounded-[15px] px-2 ${COLUMNS}`}
                    style={mine ? { background: myRowLight(teamLight(table.league, row.abbrev)) } : undefined}
                  >
                    <span className={`font-title nudge text-[15px] ${mine ? "text-ink" : "text-mute"}`}>{row.rank}</span>
                    <Crest
                      abbrev={row.abbrev}
                      side="home"
                      size={44}
                      lazy
                      style={{ filter: row.qualified || mine ? undefined : "grayscale(1) brightness(0.62)" }}
                    />
                    <span className="min-w-0 pl-2">
                      <span className={`block truncate text-[17px] font-semibold leading-[21px] ${ink}`}>{row.name}</span>
                      {score && (
                        <span className="flex items-center gap-1.5 text-sm leading-4 text-soft">
                          <span className="live-dot" />
                          {score.mine !== null && score.theirs !== null ? `${score.mine}-${score.theirs}` : "en direct"}
                        </span>
                      )}
                    </span>
                    <span className={`text-right text-base ${mine ? "text-ink" : "text-mute"}`}>{row.played}</span>
                    <span className={`font-title nudge text-right text-base ${ink}`}>{row.points}</span>
                  </PendingLink>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </>
  );
}
