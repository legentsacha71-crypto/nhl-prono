"use client";

import { useMemo, useState } from "react";
import CompetitionSwitch, { useCompetition } from "@/components/CompetitionSwitch";
import PendingLink from "@/components/PendingLink";
import Columns from "@/components/ranking/Columns";
import PodiumStage, { STEPS } from "@/components/ranking/PodiumStage";
import { useMoves } from "@/components/ranking/useMoves";
import Puck from "@/components/relief/Puck";
import type { CompetitionChoice } from "@/lib/competitionChoice";
import { formatPoints } from "@/lib/formatPoints";
import { myRowLight, playerLight } from "@/lib/light";
import { ordinal, placePlayers, pointsOf, type Period, type Placed, type PlayerPoints } from "@/lib/playerPoints";
import type { WeekWinners } from "@/lib/ranking";

// Le classement de tous les joueurs : les trois premiers sur le podium, la
// suite en lignes serrées, et ma ligne toujours à l'écran.

const FIRST = 30;
const ROW = 50;
const PUCKS = [
  { size: 74, delay: "220ms" },
  { size: 60, delay: "80ms" },
  { size: 60, delay: "0ms" },
];

const IN: Record<CompetitionChoice, string> = { tout: "", nhl: " en NHL", magnus: " en Magnus" };

export default function RankingScreen({
  players,
  total,
  me,
  choice: initialChoice,
  lastWinners,
}: {
  // Les joueurs qui ont des points, et moi dans tous les cas.
  players: PlayerPoints[];
  // Tous les joueurs inscrits.
  total: number;
  me: string;
  choice: CompetitionChoice;
  lastWinners: Record<CompetitionChoice, WeekWinners>;
}) {
  const choice = useCompetition(initialChoice);
  const [period, setPeriod] = useState<Period>("total");
  const [all, setAll] = useState(false);

  const { placed, mine, shown, ids } = useMemo(() => {
    const placed = placePlayers(players, period, choice).filter((p) => p.points > 0);
    const mine = placed.findIndex((p) => p.player.id === me);
    // Ma ligne : en tête si je suis sur le podium, à la fin de la liste si je
    // suis plus loin que les lignes affichées. Collante, elle reste visible.
    const rest = placed.slice(3, all ? undefined : FIRST);
    const last = all ? placed.length : Math.min(FIRST, placed.length);
    const shown = [...(mine >= 0 && mine < 3 ? [placed[mine]] : []), ...rest, ...(mine >= last ? [placed[mine]] : [])];
    return { placed, mine, shown, ids: shown.map((p) => p.player.id) };
  }, [players, period, choice, all, me]);
  const list = useMoves(ids, ROW);

  const self = players.find((p) => p.id === me);
  const silent = total - placed.length;
  const winners = period === "week" ? lastWinners[choice] : null;

  return (
    <>
      <CompetitionSwitch initial={initialChoice} />
      <section aria-label="Podium" className="mt-2">
        <PodiumStage height={248} top={62}>
          {STEPS.map(({ x, foot }, i) => (
            <Step key={i} x={x} foot={foot} entry={placed[i]} index={i} />
          ))}
          {placed.length === 0 && (
            <p className="absolute inset-x-4 top-[206px] text-center text-[17px] leading-[21px] text-soft">
              {period === "week" ? "Nouvelle semaine, la place est libre." : "Personne n’a encore marqué de points."}
            </p>
          )}
        </PodiumStage>
      </section>

      <section aria-label="Tous les joueurs" className="relative">
        <Columns period={period} onChange={setPeriod} />
        {winners && winners.ids.length > 0 && <LastWeek winners={winners} players={players} />}
        <ol
          ref={list}
          style={{ "--rank": shown.some((p) => p.rank > 99) ? "34px" : "26px" } as React.CSSProperties}
        >
          {shown.map((entry) => {
            const { player } = entry;
            const at = placed.indexOf(entry);
            return player.id === me ? (
              <MyRow key={player.id} entry={entry} period={period} choice={choice} note={gapNote(placed, at)} />
            ) : (
              <li key={player.id} data-id={player.id}>
                <PendingLink
                  href={`/profil/${player.id}`}
                  prefetch={false}
                  aria-label={rowLabel(entry, choice)}
                  className={`mx-4 h-[50px] ${GRID}`}
                >
                  <Cells entry={entry} period={period} choice={choice} />
                </PendingLink>
              </li>
            );
          })}
          {mine < 0 && self && (
            <MyRow
              entry={{ player: self, points: 0, rank: 0 }}
              period={period}
              choice={choice}
              note={period === "week" ? "Pas encore de points cette semaine" : "Un bon prono te fera entrer ici"}
            />
          )}
        </ol>
      </section>

      {!all && placed.length > FIRST && (
        <div className="px-3 pt-3.5">
          <button type="button" onClick={() => setAll(true)} className="btn-soft tap w-full">
            Voir les {placed.length} joueurs classés
          </button>
        </div>
      )}
      {silent > 0 && placed.length > 0 && (
        <p className="mx-4 mt-3.5 text-[15px] leading-5 text-mute">
          {silent > 1 ? `${formatPoints(silent)} joueurs n’ont` : "Un joueur n’a"}{" "}
          {period === "week" ? `pas marqué de points${IN[choice]} cette semaine.` : `pas encore marqué de points${IN[choice]}.`}
        </p>
      )}
    </>
  );
}

// « 1 234 pts derrière Zora ».
export function gapNote(placed: Placed[], at: number): string {
  const { points } = placed[at];
  const ahead = placed[at - 1];
  if (!ahead) {
    const next = placed[1];
    if (!next) return "Personne d’autre pour le moment";
    return next.points === points
      ? `À égalité avec ${next.player.name}`
      : `${formatPoints(points - next.points)} pts devant ${next.player.name}`;
  }
  return ahead.points === points
    ? `À égalité avec ${ahead.player.name}`
    : `${formatPoints(ahead.points - points)} pts derrière ${ahead.player.name}`;
}

function rowLabel({ player, rank }: Placed, choice: CompetitionChoice): string {
  const place = rank > 0 ? ordinal(rank) : "Pas encore de place";
  return `${place}, ${player.name}, ${pointsOf(player, "total", choice)} points, dont ${pointsOf(player, "week", choice)} cette semaine`;
}

const GRID =
  "grid grid-cols-[var(--rank)_34px_minmax(0,1fr)_56px_64px] content-center items-center gap-x-2 text-left";

function Cells({
  entry: { player, rank },
  period,
  choice,
  mine = false,
}: {
  entry: Placed;
  period: Period;
  choice: CompetitionChoice;
  mine?: boolean;
}) {
  const week = pointsOf(player, "week", choice);
  const span = mine ? "row-span-2" : "";
  return (
    <>
      <span className={`font-title nudge text-[15px] ${span} ${mine ? "text-ink" : "text-mute"}`}>{rank || "–"}</span>
      <Puck name={player.name} avatarUrl={player.avatarUrl} favorite={player.favorite} size={34} className={span} />
      <span className="min-w-0 truncate text-[17px] font-semibold leading-[21px]">{player.name}</span>
      <span
        className={`whitespace-nowrap text-right text-[15px] font-semibold ${mine || period === "week" ? "text-ink" : "text-mute"}`}
      >
        {week > 0 ? `+${formatPoints(week)}` : "0"}
      </span>
      <span
        className={`font-title nudge whitespace-nowrap text-right text-base ${mine || period === "total" ? "text-ink" : "text-mute"}`}
      >
        {formatPoints(pointsOf(player, "total", choice))}
      </span>
    </>
  );
}

function MyRow({
  entry,
  period,
  choice,
  note,
}: {
  entry: Placed;
  period: Period;
  choice: CompetitionChoice;
  note: string;
}) {
  const light = playerLight(entry.player.favorite);
  return (
    <li
      data-id={entry.player.id}
      className="sticky z-[5] px-2 py-1"
      style={{ top: "calc(var(--bar-top) + 37px)", bottom: "calc(var(--bar-bottom) + 28px)" }}
    >
      <PendingLink
        href="/profil"
        aria-label={`Toi\u00a0: ${rowLabel(entry, choice)}. ${note}`}
        className={`tap h-16 rounded-[18px] px-2 ${GRID}`}
        style={{
          background: myRowLight(light),
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.26), inset 0 0 0 1px rgba(255,255,255,0.05), 0 2px 0 #020304, 0 7px 14px rgba(7,8,10,0.6), -24px 14px 26px -24px ${light[1]}`,
        }}
      >
        <Cells entry={entry} period={period} choice={choice} mine />
        <span className="col-[3/6] truncate text-[15px] leading-[19px] text-[#f1f2f5]">{note}</span>
      </PendingLink>
    </li>
  );
}

function Step({
  x,
  foot,
  entry,
  index,
}: {
  x: number;
  foot: number;
  entry: Placed | undefined;
  index: number;
}) {
  if (!entry) return null;
  const { player, points } = entry;
  const { size, delay } = PUCKS[index];
  return (
    <PendingLink
      href={`/profil/${player.id}`}
      prefetch={false}
      aria-label={`${ordinal(entry.rank)}, ${player.name}, ${points} points`}
      className="absolute top-0 h-[246px] w-[116px] text-center"
      style={{ left: x - 58 }}
    >
      <span
        aria-hidden="true"
        className="absolute h-2.5 rounded-full"
        style={{
          left: 58 - size * 0.36,
          top: foot - 6,
          width: size * 0.72,
          background: "radial-gradient(closest-side, rgba(0,0,0,0.75), transparent)",
        }}
      />
      {/* Un nouveau venu sur la marche y tombe. */}
      <Puck
        key={player.id}
        name={player.name}
        avatarUrl={player.avatarUrl}
        favorite={player.favorite}
        size={size}
        eager
        className="drop !absolute"
        style={{ left: 58 - size / 2, top: foot - size, animationDuration: "460ms", animationDelay: delay }}
      />
      <span className={`absolute inset-x-0 top-[203px] ${index === 0 ? "px-0.5" : "px-[7px]"}`}>
        <span
          className={`block truncate font-semibold leading-5 ${player.name.length > 14 ? "text-[15px]" : "text-[17px]"}`}
        >
          {player.name}
        </span>
        <span className="font-title block text-base leading-5">{formatPoints(points)} pts</span>
      </span>
    </PendingLink>
  );
}

// Qui a gagné la semaine passée.
function LastWeek({ winners, players }: { winners: WeekWinners; players: PlayerPoints[] }) {
  const champions = winners.ids.map((id) => players.find((p) => p.id === id)).filter((p) => p !== undefined);
  if (champions.length === 0) return null;
  return (
    <div className="mx-4 flex min-h-11 items-center gap-2 border-b border-line pb-1 text-[15px] leading-[19px]">
      <span className="flex-none text-mute">Semaine dernière</span>
      <span className="ml-auto flex min-w-0 items-center gap-1.5">
        {champions.length === 1 && (
          <Puck name={champions[0].name} avatarUrl={champions[0].avatarUrl} favorite={champions[0].favorite} size={26} />
        )}
        <span className="min-w-0 truncate font-semibold">{champions.map((p) => p.name).join(", ")}</span>
      </span>
      <span className="font-title nudge flex-none text-gold">+{formatPoints(winners.points)}</span>
    </div>
  );
}
