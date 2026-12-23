"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Table2 } from "lucide-react";
import CompetitionSwitch, { useCompetition } from "@/components/CompetitionSwitch";
import { RowsGhost } from "@/components/Ghosts";
import PendingLink from "@/components/PendingLink";
import ShareDayButton from "@/components/ShareDayButton";
import CalendarSheet from "./CalendarSheet";
import GameRow from "./GameRow";
import { useMatchDay } from "@/components/MatchDayProvider";
import { useMatchLayer } from "./useMatchLayer";
import { useMatchViews, type MatchRowData } from "./useMatchViews";
import { useClock } from "./useClock";
import { addDays, matchDayKey, parisDateKey } from "@/lib/gameDates";
import { dayTitle, type DayStat, type League, type MatchDay } from "@/lib/matchDayTypes";
import { byStart, hourLabel, itemsOf, whenLabel } from "@/lib/matchView";
import { usePicks } from "@/lib/usePicks";
import { hapticTap } from "@/lib/native";
import type { CompetitionChoice } from "@/lib/competitionChoice";
import type { PlayerContext } from "@/lib/player";

// Page Matchs : le soir choisi en titre, puis ses matchs, en direct d'abord,
// puis ce qui reste à jouer, puis les résultats.

const WEEKDAY = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" });
const SHORT = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

function titleOf(day: string, today: string): { title: string; date: string } {
  const at = new Date(`${day}T12:00:00Z`);
  if (day === today) return { title: "Ce soir", date: SHORT.format(at) };
  if (day === addDays(today, -1)) return { title: "Hier soir", date: SHORT.format(at) };
  if (day === addDays(today, 1)) return { title: "Demain", date: SHORT.format(at) };
  const weekday = WEEKDAY.format(at);
  return { title: weekday.charAt(0).toUpperCase() + weekday.slice(1), date: DATE.format(at) };
}

// « Ce soir, 20 h » aujourd'hui ; « 20 h » ou « Dans la nuit, 1 h » un autre soir.
function hourTitle(iso: string, today: string): string {
  const day = matchDayKey(iso);
  if (day === today) return whenLabel(iso, today);
  return parisDateKey(iso) === day ? hourLabel(iso) : `Dans la nuit, ${hourLabel(iso)}`;
}

type Group = { key: string; title: string; aside?: string; rows: MatchRowData[] };

const pts = (n: number) => (n > 0 ? `+${n} pts` : "0 pt");

function groupsOf(rows: MatchRowData[], today: string): Group[] {
  const live = rows.filter((r) => r.view.phase === "live" || r.view.phase === "closed");
  const next = rows.filter((r) => r.view.phase === "open" || r.view.phase === "provisional");
  const done = rows.filter((r) => r.view.phase === "finished");
  const total = (list: MatchRowData[]) => {
    const known = list.filter((r) => r.view.gain !== null);
    return known.length > 0 ? known.reduce((sum, r) => sum + r.view.gain!, 0) : null;
  };
  const groups: Group[] = [];
  if (live.length > 0) {
    const sum = total(live);
    groups.push({
      key: "live",
      title: "En direct",
      aside: sum === null ? undefined : `${pts(sum)} pour le moment`,
      rows: live,
    });
  }
  for (const row of next) {
    const title = hourTitle(row.item.game.startTimeUTC, today);
    const current = groups[groups.length - 1];
    if (current?.title === title) current.rows.push(row);
    else groups.push({ key: title, title, rows: [row] });
  }
  if (done.length > 0) {
    const sum = total(done);
    groups.push({ key: "done", title: "Terminés", aside: sum === null ? undefined : pts(sum), rows: done });
  }
  return groups;
}

// Message « Envoyer mes pronos à mes potes », avec les points des matchs
// notés.
function shareText(league: League, day: string, rows: MatchRowData[]): string {
  let total = 0;
  let allGraded = true;
  const lines = rows.map(({ item, view }) => {
    const { homeTeam, awayTeam } = item.game;
    const line = `${homeTeam.abbrev} ${view.pick![0]}-${view.pick![1]} ${awayTeam.abbrev}`;
    if (view.phase !== "finished" || view.gain === null) {
      allGraded = false;
      return line;
    }
    total += view.gain;
    return view.exact ? `${line} 🎯 +${view.gain}` : view.gain > 0 ? `${line} ✅ +${view.gain}` : `${line} ❌`;
  });
  return [
    `🏒 Mes pronos ${league === "nhl" ? "NHL" : "Ligue Magnus"} du ${dayTitle(day)} :`,
    ...lines,
    ...(allGraded ? [`Total : +${total} pts`] : []),
    "",
    "Viens jouer avec moi sur La Nuit Hockey 👇",
  ].join("\n");
}

function EmptyDay({ data, choice }: { data: MatchDay; choice: CompetitionChoice }) {
  const { select } = useMatchDay();
  const next =
    choice === "tout"
      ? ([data.nhl.nextDay, data.magnus.nextDay].filter((d): d is string => !!d).sort()[0] ?? null)
      : data[choice].nextDay;
  return (
    <div className="px-6 pt-12 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- voir Crest.tsx */}
      <img src="/3d/palet.webp" alt="" width={120} height={120} className="reflect mx-auto h-[120px] w-[120px]" />
      <h2 className="font-poster mt-3 text-[23px] leading-7">Pas de match</h2>
      <p className="mx-auto mt-1.5 max-w-xs text-[17px] leading-[23px] text-soft">
        {choice === "tout" ? "Rien au programme ce soir-là, ni en NHL ni en Ligue Magnus." : data[choice].emptyMessage}
      </p>
      {next && (
        <button type="button" onClick={() => select(next)} className="btn-main tap mt-6">
          Voir {dayTitle(next)}
        </button>
      )}
    </div>
  );
}

function DayList({ data, choice, player }: { data: MatchDay; choice: CompetitionChoice; player: PlayerContext }) {
  const { today, retry } = useMatchDay();
  const picks = usePicks();
  const now = useClock(data.at);
  const rows = useMatchViews([...itemsOf(data, choice)].sort(byStart), data.at);
  const { layer, open } = useMatchLayer({ rows, now, today, player, onChanged: retry });

  // Match fini mais pas encore noté, ou coup d'envoi passé : on redemande les
  // données de temps en temps, jusqu'à avoir les points ou le score.
  const waiting = rows.some(
    ({ view }) => view.phase === "closed" || (view.phase === "finished" && view.pick !== null && view.gain === null),
  );
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") retry();
    }, 120_000);
    return () => clearInterval(timer);
  }, [waiting, retry]);

  if (rows.length === 0) return <EmptyDay data={data} choice={choice} />;

  const groups = groupsOf(rows, today);
  const shares = (["nhl", "magnus"] as const)
    .map((league) => ({ league, rows: rows.filter((r) => r.item.league === league && r.view.pick) }))
    .filter((s) => s.rows.length > 0);

  return (
    <>
      {groups.map((group) => (
        <section key={group.key}>
          <h2 className="flex justify-between gap-3 px-4 pb-2 pt-2.5 text-[15px] leading-[18px] text-mute">
            {group.title}
            {group.aside && <span className="font-semibold text-ink">{group.aside}</span>}
          </h2>
          <ul className="space-y-2.5 px-3 pb-2.5">
            {group.rows.map(({ item, view }) => (
              <li key={item.game.id}>
                <GameRow
                  item={item}
                  view={view}
                  failed={picks[item.game.id]?.status === "error"}
                  onOpen={() =>
                    open(
                      item.game.id,
                      groups.flatMap((g) => g.rows),
                    )
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="space-y-3 px-3 pt-5">
        {shares.map(({ league, rows: mine }) => (
          <ShareDayButton
            key={league}
            label={
              shares.length > 1
                ? `Envoyer mes pronos ${league === "nhl" ? "NHL" : "Magnus"} à mes potes`
                : "Envoyer mes pronos à mes potes"
            }
            text={shareText(league, data.day, mine)}
            league={league}
            games={mine.map(({ item }) => ({
              id: item.game.id,
              home: item.game.homeTeam.abbrev,
              away: item.game.awayTeam.abbrev,
            }))}
          />
        ))}
      </div>
      {layer}
    </>
  );
}

export default function MatchesScreen({
  choice: initialChoice,
  dayStats,
  player,
}: {
  choice: CompetitionChoice;
  dayStats: Record<string, DayStat>;
  player: PlayerContext;
}) {
  const { today, day, data, failed, select, retry } = useMatchDay();
  const choice = useCompetition(initialChoice);
  const [calendar, setCalendar] = useState(false);
  const { title, date } = titleOf(day, today);

  const go = (to: string) => {
    void hapticTap();
    select(to);
  };

  return (
    <>
      <div className="flex h-14 items-center pl-1.5 pr-0.5">
        <h1 className="min-w-0">
          <button
            type="button"
            aria-label={`${title}, ${dayTitle(day)}\u00a0: choisir un autre soir`}
            onClick={() => setCalendar(true)}
            className="flex h-11 items-center gap-2 whitespace-nowrap px-2.5"
          >
            <span className="font-poster text-2xl leading-7">{title}</span>
            <span className="nudge text-base text-mute">{date}</span>
            <ChevronDown size={18} strokeWidth={2.4} aria-hidden="true" className="nudge -ml-1 text-mute" />
          </button>
        </h1>
        <span className="ml-auto flex flex-none">
          <PendingLink href="/matches/equipes" aria-label="Classement des équipes" className="grid h-11 w-11 place-items-center text-[#d5dae0]">
            <Table2 size={22} aria-hidden="true" />
          </PendingLink>
          <button type="button" aria-label="Soir précédent" onClick={() => go(addDays(day, -1))} className="grid h-11 w-11 place-items-center">
            <ChevronLeft size={24} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Soir suivant" onClick={() => go(addDays(day, 1))} className="grid h-11 w-11 place-items-center">
            <ChevronRight size={24} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </span>
      </div>
      <CompetitionSwitch initial={initialChoice} className="mb-1.5" />

      {failed ? (
        <div className="px-6 pt-16 text-center">
          <p className="text-[17px] leading-[23px] text-soft">Impossible de charger les matchs de ce soir-là.</p>
          <button type="button" onClick={retry} className="btn-soft tap mt-5 w-full">
            Réessayer
          </button>
        </div>
      ) : data && data.day === day ? (
        <DayList key={day} data={data} choice={choice} player={player} />
      ) : (
        <div role="status">
          <span className="sr-only">Chargement des matchs…</span>
          <RowsGhost />
        </div>
      )}

      {calendar && (
        <CalendarSheet
          day={day}
          today={today}
          choice={choice}
          dayStats={dayStats}
          onClose={() => setCalendar(false)}
          onPick={(d) => {
            setCalendar(false);
            select(d);
          }}
        />
      )}
    </>
  );
}
