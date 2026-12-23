"use client";

import type { ReactNode } from "react";
import { Target, Zap } from "lucide-react";
import Crest from "@/components/relief/Crest";
import PickTiles from "@/components/relief/Tiles";
import { Rim } from "@/components/relief/Arena";
import { matchLight, rowLight } from "@/lib/light";
import type { League } from "@/lib/matchDayTypes";
import type { Outcome } from "@/lib/odds";

// Une ligne de match : chaque équipe éclaire son côté, et celle qui perd
// s'éteint. La même partout (Matchs, profil, ligue, face-à-face).

export type RowTeam = { abbrev: string; name: string };

function Side({
  team,
  away = false,
  on,
  note,
  dot = false,
  lazy,
}: {
  team: RowTeam;
  away?: boolean;
  on: boolean;
  note?: ReactNode;
  dot?: boolean;
  lazy: boolean;
}) {
  // Deux mots, deux lignes : « Maple / Leafs », « Cergy- / Pontoise ».
  const name = team.name.replace(/ /, "\n").replace(/-/, "-\n");
  // « Blackhawks », « Hurricanes » : un peu plus petits, pour tenir.
  const long = name.split("\n").some((word) => word.length > 9);
  return (
    <span className={`relative flex min-w-0 items-center gap-px ${away ? "flex-row-reverse" : ""}`}>
      <Crest
        abbrev={team.abbrev}
        side={away ? "away" : "home"}
        // Un peu plus petit sur les écrans étroits, pour que le nom tienne.
        size="min(70px, calc((100vw - 240px) * 0.52))"
        lazy={lazy}
        className={`glow ${away ? "-ml-[3px] -mr-1" : "-ml-1 -mr-[3px]"}`}
        style={{ filter: on ? undefined : "brightness(0.4) saturate(0.6)" }}
      />
      <span className={`block min-w-0 flex-1 ${away ? "text-right" : "text-left"}`} style={{ opacity: on ? 1 : 0.66 }}>
        <span className={`block whitespace-pre-line font-semibold leading-[17px] ${long ? "text-[14.4px]" : "text-base"}`}>
          {name}
        </span>
        {note && (
          <span
            className={`mt-0.5 flex items-center gap-[5px] whitespace-nowrap text-sm leading-[17px] text-[#e3e6eb] ${
              away ? "justify-end" : ""
            }`}
          >
            {dot && <span className="live-dot" />}
            {note}
          </span>
        )}
      </span>
    </span>
  );
}

export default function MatchRow({
  league,
  home,
  away,
  outcome,
  homeNote,
  awayNote,
  live = false,
  lazy = false,
  label,
  onOpen,
  children,
}: {
  league: League;
  home: RowTeam;
  away: RowTeam;
  // Qui est éclairé : le gagnant, les deux en cas de nul ou avant le match.
  outcome: Outcome | null;
  homeNote?: ReactNode;
  awayNote?: ReactNode;
  live?: boolean;
  // Longue liste : blasons chargés seulement à l'approche de l'écran.
  lazy?: boolean;
  // Lu à voix haute ; sans lui, la ligne est décrite par ce qui l'entoure.
  label?: string;
  onOpen?: () => void;
  // Au centre : prono, « À faire » ou score.
  children: ReactNode;
}) {
  const lights = matchLight(league, home.abbrev, away.abbrev);
  const homeOn = outcome !== "away";
  const awayOn = outcome !== "home";
  const className =
    "relative grid h-[78px] w-full grid-cols-[minmax(0,1fr)_86px_minmax(0,1fr)] items-center rounded-[18px] bg-[#101217] text-left";
  const style = {
    boxShadow: [
      "0 2px 0 #020304",
      homeOn ? `-26px 14px 26px -26px ${lights[0][1]}` : "0 0 0 0 #000",
      awayOn ? `26px 14px 26px -26px ${lights[1][1]}` : "0 0 0 0 #000",
    ].join(", "),
  };
  const content = (
    <>
      <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-[18px]">
        <span
          className="glow absolute inset-y-0 left-0 right-[38%]"
          style={{ background: rowLight(lights[0], "home"), opacity: homeOn ? 1 : 0 }}
        />
        <span
          className="glow absolute inset-y-0 left-[38%] right-0"
          style={{ background: rowLight(lights[1], "away"), opacity: awayOn ? 1 : 0 }}
        />
        <Rim radius={18} />
      </span>
      <Side team={home} on={homeOn} note={homeNote} dot={live} lazy={lazy} />
      <span className="relative flex flex-col items-center gap-[5px]">{children}</span>
      <Side team={away} away on={awayOn} note={awayNote} lazy={lazy} />
    </>
  );

  return onOpen ? (
    <button type="button" onClick={onOpen} aria-label={label} className={`tap ${className}`} style={style}>
      {content}
    </button>
  ) : (
    <div role="img" aria-label={label} aria-hidden={!label} className={className} style={style}>
      {content}
    </div>
  );
}

// ---------- ce qui se lit au centre

export function RowPick({
  pick,
  points,
  bonus,
  boosted = false,
  failed = false,
}: {
  pick: readonly [number, number];
  points: number | null;
  bonus: number | null;
  boosted?: boolean;
  failed?: boolean;
}) {
  return (
    <>
      <PickTiles home={pick[0]} away={pick[1]} />
      {failed ? (
        <span className="whitespace-nowrap text-sm font-semibold leading-[17px] text-alert">Pas enregistré</span>
      ) : points !== null ? (
        <span className="flex items-center gap-[5px] whitespace-nowrap text-sm font-semibold leading-[17px]">
          {boosted && <Zap size={13} strokeWidth={2.4} aria-hidden="true" className="-mr-0.5 shrink-0 text-gold" />}
          <span>{points} pts</span>
          {bonus !== null && (
            <span className="flex items-center gap-0.5 text-gold">
              <Target size={13} strokeWidth={2.3} aria-hidden="true" />+{bonus}
            </span>
          )}
        </span>
      ) : null}
    </>
  );
}

export function RowTodo({ drawPoints }: { drawPoints: number | null }) {
  return (
    <>
      <span
        className="font-title grid h-9 w-20 place-items-center rounded-xl text-sm text-[#05070a]"
        style={{
          background: "linear-gradient(180deg, oklch(75% 0.15 235), oklch(68.5% 0.169 237.3) 60%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.5), 0 2px 0 oklch(47% 0.13 240)",
        }}
      >
        À faire
      </span>
      {drawPoints !== null && (
        <span className="whitespace-nowrap text-sm leading-[17px] text-[#e3e6eb]">nul {drawPoints} pts</span>
      )}
    </>
  );
}

export function RowScore({
  score,
  gain,
  exact = false,
  note,
}: {
  score: readonly [number, number] | null;
  gain: number | null;
  exact?: boolean;
  // Sous le score quand il n'y a pas de points à montrer.
  note?: string;
}) {
  return (
    <>
      <span className="score font-poster whitespace-nowrap text-[32px] leading-[34px]">
        {score ? `${score[0]}-${score[1]}` : "–"}
      </span>
      {gain !== null ? (
        <span
          className={`-mt-[3px] flex items-center gap-[3px] whitespace-nowrap text-[15px] font-semibold leading-[18px] ${
            exact ? "text-gold" : gain > 0 ? "text-ink" : "text-mute"
          }`}
        >
          {exact && <Target size={14} strokeWidth={2.3} aria-hidden="true" />}
          {gain > 0 ? `+${gain} pts` : "0 pt"}
        </span>
      ) : note ? (
        <span className="-mt-[3px] whitespace-nowrap text-sm leading-[18px] text-mute">{note}</span>
      ) : null}
    </>
  );
}
