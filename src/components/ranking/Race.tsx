"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import CompetitionSwitch, { useCompetition } from "@/components/CompetitionSwitch";
import PendingLink from "@/components/PendingLink";
import Columns from "@/components/ranking/Columns";
import { prefersStill, RISE } from "@/components/ranking/useMoves";
import { Ice } from "@/components/relief/Arena";
import { Digit } from "@/components/relief/Digits";
import Puck from "@/components/relief/Puck";
import type { CompetitionChoice } from "@/lib/competitionChoice";
import { formatPoints } from "@/lib/formatPoints";
import { playerLight, rivalLight, type Light } from "@/lib/light";
import { ordinal, placePlayers, pointsOf, type Period, type Placed, type PlayerPoints } from "@/lib/playerPoints";

// Le classement d'une ligue ou entre amis : chaque joueur est un palet qui
// avance sur la glace, d'autant plus loin qu'il a de points. Le premier est au
// bout de la piste.

const LANE = 78;
const PUCK = 42;
// Degrés qu'un palet tourne en roulant d'un bout à l'autre.
const ROLL = 843;
const GLIDE = "cubic-bezier(0.3, 0.7, 0.2, 1)";

// Longueur de la traînée d'un palet, jusqu'à son centre.
const trail = (f: number) => `calc((100% - ${PUCK}px) * ${f.toFixed(4)} + ${PUCK / 2}px)`;

type Lane = Placed & {
  // Chemin parcouru, de 0 au départ à 1 pour le premier.
  f: number;
};

export default function Race({
  players,
  me,
  choice: initialChoice,
  since,
}: {
  players: PlayerPoints[];
  me: string;
  choice: CompetitionChoice;
  // Période du total : « depuis le 14 octobre », « cette saison ».
  since: string;
}) {
  const choice = useCompetition(initialChoice);
  const [period, setPeriod] = useState<Period>("total");
  // Les palets roulent depuis le départ à l'ouverture ; ensuite, d'une place
  // à l'autre (useGlide).
  const [started, setStarted] = useState(false);
  const lanes = useMemo<Lane[]>(() => {
    const placed = placePlayers(players, period, choice);
    const best = placed[0]?.points ?? 0;
    return placed.map((p) => ({ ...p, f: best > 0 ? p.points / best : 0 }));
  }, [players, period, choice]);
  const list = useGlide(lanes);
  const mine = players.find((p) => p.id === me)?.favorite ?? null;

  return (
    <div className="relative isolate">
      <CompetitionSwitch initial={initialChoice} onChange={() => setStarted(true)} />
      <MyPlace
        key={`${period}-${choice}`}
        lanes={lanes}
        me={me}
        light={playerLight(mine)}
        since={period === "week" ? "cette semaine" : since}
      />
      <section aria-label="La course" className="relative">
        <Columns
          period={period}
          onChange={(next) => {
            setStarted(true);
            setPeriod(next);
          }}
        />
        <ol ref={list}>
          {lanes.map((lane) => (
            <LaneRow
              key={lane.player.id}
              lane={lane}
              light={lane.player.id === me ? playerLight(mine) : rivalLight(mine, lane.player.favorite)}
              isMe={lane.player.id === me}
              period={period}
              choice={choice}
              entering={!started}
            />
          ))}
        </ol>
      </section>
    </div>
  );
}

// D'un tri à l'autre, chaque palet roule de son ancienne place à la nouvelle,
// et les lignes changent d'ordre.
function useGlide(lanes: Lane[]) {
  const list = useRef<HTMLOListElement>(null);
  const before = useRef<Map<string, { i: number; f: number }> | null>(null);

  useLayoutEffect(() => {
    const old = before.current;
    before.current = new Map(lanes.map((l, i) => [l.player.id, { i, f: l.f }]));
    if (!old || !list.current || prefersStill()) return;
    list.current.querySelectorAll<HTMLElement>("li[data-id]").forEach((row, i) => {
      const from = old.get(row.dataset.id ?? "");
      const f = lanes[i]?.f ?? 0;
      if (!from || (from.i === i && from.f === f)) return;
      row.animate([{ transform: `translateY(${(from.i - i) * LANE}px)` }, { transform: "none" }], {
        duration: 500,
        easing: RISE,
      });
      const roll = { duration: 600 + 500 * Math.abs(f - from.f), easing: GLIDE };
      row
        .querySelector("[data-puck]")
        ?.animate([{ transform: `translateX(${from.f * 100}%)` }, { transform: `translateX(${f * 100}%)` }], roll);
      row
        .querySelector("[data-face]")
        ?.animate([{ transform: `rotate(${(from.f - f) * ROLL}deg)` }, { transform: "none" }], roll);
      row.querySelector("[data-trail]")?.animate([{ width: trail(from.f) }, { width: trail(f) }], roll);
    });
  }, [lanes]);

  return list;
}

function LaneRow({
  lane: { player, rank, f },
  light,
  isMe,
  period,
  choice,
  entering,
}: {
  lane: Lane;
  light: Light;
  isMe: boolean;
  period: Period;
  choice: CompetitionChoice;
  entering: boolean;
}) {
  const week = pointsOf(player, "week", choice);
  const total = pointsOf(player, "total", choice);
  const enter = (name: string): CSSProperties =>
    entering ? { animation: `${name} ${(0.6 + 0.5 * f).toFixed(2)}s ${GLIDE} backwards` } : {};
  const moves = entering ? "moves" : "";
  return (
    // overflow-hidden : ce qui porte le palet dépasse de l'écran à droite.
    <li data-id={player.id} className="overflow-hidden px-3">
      <PendingLink
        href={isMe ? "/profil" : `/profil/${player.id}`}
        prefetch={false}
        aria-label={`${ordinal(rank)}, ${isMe ? "toi" : player.name}, ${total} points, dont ${week} cette semaine`}
        className="relative block"
        style={{ height: LANE }}
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-2.5 h-px"
          style={{ background: "linear-gradient(90deg, rgba(255,255,255,0.03), rgba(255,255,255,0.26))" }}
        />
        <span
          aria-hidden="true"
          data-trail
          className={`trail bottom-2.5 left-0 ${moves}`}
          style={{
            width: trail(f),
            background: `linear-gradient(90deg, ${light[2]}00, ${light[2]} 32%, ${light[1]} 80%, ${light[0]})`,
            ...enter("trail-grow"),
          }}
        />
        <span
          aria-hidden="true"
          data-puck
          className={`absolute bottom-2 left-0 ${moves}`}
          style={{ right: PUCK, transform: `translateX(${f * 100}%)`, ...enter("puck-roll") }}
        >
          <span
            className="absolute -bottom-1 left-[5px] h-2 w-8 rounded-full"
            style={{ background: "radial-gradient(closest-side, rgba(0,0,0,0.8), transparent)" }}
          />
          <Puck
            name={player.name}
            avatarUrl={player.avatarUrl}
            light={light}
            size={PUCK}
            innerClassName={moves}
            innerStyle={{ ...enter("puck-spin"), ...({ "--from-r": `${-f * ROLL}deg` } as CSSProperties) }}
          />
        </span>
        <span className="absolute inset-x-0 top-0 grid h-[26px] grid-cols-[20px_minmax(0,1fr)_56px_64px] items-center gap-x-2 px-1">
          <span className={`font-title nudge text-[15px] ${isMe ? "text-ink" : "text-mute"}`}>{rank}</span>
          <span className={`truncate text-[17px] font-semibold leading-[21px] ${isMe ? "text-white" : "text-[#d9dce2]"}`}>
            {player.name}
          </span>
          <span
            className={`whitespace-nowrap text-right text-[15px] font-semibold ${period === "week" ? "text-ink" : "text-mute"}`}
          >
            {week > 0 ? `+${formatPoints(week)}` : "0"}
          </span>
          <span
            className={`font-title nudge whitespace-nowrap text-right text-base ${period === "total" ? "text-ink" : "text-mute"}`}
          >
            {formatPoints(total)}
          </span>
        </span>
      </PendingLink>
    </li>
  );
}

// Où j'en suis, en grand : ma place en relief, et l'écart avec celui qui me
// précède (ou avec le deuxième, si je mène).
function MyPlace({ lanes, me, light, since }: { lanes: Lane[]; me: string; light: Light; since: string }) {
  const at = lanes.findIndex((l) => l.player.id === me);
  if (at < 0) return null;
  const { rank, points } = lanes[at];
  const blank = lanes[0].points === 0;
  const { big, small } = standing(lanes, at);
  const digits = blank ? [] : [...String(rank)];
  return (
    <section aria-label="Ma place" className="relative mt-2 h-[134px]">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-[34px] -top-16 -z-10 overflow-hidden"
        style={{ WebkitMaskImage: FADE, maskImage: FADE }}
      >
        <span
          className="absolute inset-0"
          style={{
            background: `radial-gradient(62% 74% at 17% 62%, ${light[1]} 0%, ${light[2]} 46%, transparent 100%)`,
          }}
        />
        <span className="mist absolute inset-0" />
        <Ice style={{ left: -60, right: -60, top: 104, height: 110, opacity: 0.5 }} />
      </span>
      {blank ? (
        <Puck
          name={lanes[at].player.name}
          avatarUrl={lanes[at].player.avatarUrl}
          light={light}
          size={92}
          eager
          className="drop !absolute left-5 top-3"
        />
      ) : (
        <span role="img" aria-label={`Ta place\u00a0: ${ordinal(rank)}`} className="absolute left-2 top-0 flex">
          {digits.map((d, i) => (
            <Digit
              key={i}
              value={d}
              kind={rank === 1 ? "gold" : "home"}
              size={digits.length > 1 ? 88 : 114}
              className="reflect drop -mr-3.5"
              style={{ animationDuration: "420ms", animationDelay: `${i * 50}ms` }}
            />
          ))}
        </span>
      )}
      <p className={`absolute left-[134px] right-3 ${blank ? "top-6" : "top-[22px]"}`}>
        <span className="font-poster block whitespace-nowrap text-[26px] leading-[31px]">{big}</span>
        <span className="mt-px block truncate text-[17px] font-semibold leading-[22px]">{small}</span>
        <span className="mt-[3px] block text-[15px] leading-5 text-soft">
          {blank || lanes.length === 1 ? sentence(since) : `${ordinal(rank)} sur ${lanes.length}, ${since}`}
          <span className="sr-only">, {points} points</span>
        </span>
      </p>
    </section>
  );
}

const FADE = "linear-gradient(180deg, transparent, #000 36%, #000 56%, transparent 85%)";

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function standing(lanes: Lane[], at: number): { big: string; small: string } {
  const { points } = lanes[at];
  if (lanes[0].points === 0) return { big: "Départ\u00a0!", small: "Personne n’a encore marqué" };
  const rival = lanes[at === 0 ? 1 : at - 1];
  if (!rival) return { big: `${formatPoints(points)} pts`, small: "Ajoute un pote pour comparer" };
  const gap = Math.abs(rival.points - points);
  if (gap === 0) return { big: "Égalité", small: `avec ${rival.player.name}` };
  if (at > 0) return { big: `${formatPoints(gap)} pts`, small: `derrière ${rival.player.name}` };
  return rival.points === 0
    ? { big: `+${formatPoints(points)} pts`, small: "Tes potes n’ont rien marqué" }
    : { big: `${formatPoints(gap)} pts`, small: `devant ${rival.player.name}` };
}
