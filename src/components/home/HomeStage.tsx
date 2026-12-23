"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Fact from "./Fact";
import Posters from "./Posters";
import PendingLink from "@/components/PendingLink";
import PointsCounter from "@/components/PointsCounter";
import { useCompetition } from "@/components/CompetitionSwitch";
import { useClock } from "@/components/match/useClock";
import { useMatchLayer } from "@/components/match/useMatchLayer";
import { useMatchViews, type MatchRowData } from "@/components/match/useMatchViews";
import { setChoice, type CompetitionChoice } from "@/lib/competitionChoice";
import { addDays } from "@/lib/gameDates";
import { dayTitle, type MatchDay } from "@/lib/matchDayTypes";
import { byStart, capitalize, hourLabel, itemsOf, plural, type MatchItem } from "@/lib/matchView";
import { setPendingHref } from "@/lib/navigationPending";
import type { PlayerContext } from "@/lib/player";
import { takeWantedPicks } from "@/lib/startPicks";

// L'accueil met une seule chose en vedette, selon le moment : les résultats
// de la nuit jusqu'à midi, sinon les pronos à faire, sinon les matchs en
// direct, sinon mes pronos déjà faits. Le reste tient dans les trois chiffres
// en dessous.

export type LastEvening = { label: string; day: string; points: number; good: number; graded: number };

const matchesOf = (day: string) => `/matches?jour=${day}`;

const NONE: MatchItem[] = [];
const MAX_POSTERS = 12;

const points = (n: number) => (n > 0 ? `+${n.toLocaleString("fr-FR")}` : "0");
const isPlayed = (r: MatchRowData) => r.view.phase === "finished" && r.view.pick !== null;

// Bilan d'une liste de matchs : points, bons pronos, matchs déjà comptés.
function tally(rows: MatchRowData[]) {
  const counted = rows.filter((r) => r.view.gain !== null);
  return {
    points: counted.reduce((sum, r) => sum + r.view.gain!, 0),
    good: counted.filter((r) => r.view.gain! > 0).length,
    counted: counted.length,
  };
}

function dayWord(day: string, today: string): string {
  if (day === today) return "Ce soir";
  if (day === addDays(today, -1)) return "Cette nuit";
  if (day === addDays(today, 1)) return "Demain";
  // « Samedi », ou « Samedi 9 » dans plus d'une semaine.
  const [weekday, number] = dayTitle(day).split(" ");
  return capitalize(day > addDays(today, 6) ? `${weekday} ${number}` : weekday);
}

type Featured = {
  key: "results" | "todo" | "live" | "ready";
  title: ReactNode;
  aside: string;
  rows: MatchRowData[];
  action: string;
  // Sans adresse : le bouton lance les pronos.
  href?: string;
};

export default function HomeStage({
  choice: initialChoice,
  today,
  night,
  last,
  evening,
  firstTime,
  player,
  userId,
  children,
}: {
  choice: CompetitionChoice;
  // Le jour dont on parle (spokenDay).
  today: string;
  // Le soir où l'on joue : ce soir, ou le prochain.
  night: MatchDay;
  // La nuit qui vient de finir, jusqu'à midi.
  last: MatchDay | null;
  // Ma dernière soirée jouée.
  evening: LastEvening | null;
  // N'a encore jamais fait de prono.
  firstTime: boolean;
  player: PlayerContext;
  userId: string;
  // Les deux autres chiffres (classement, ligue), chargés de leur côté.
  children: ReactNode;
}) {
  const router = useRouter();
  const choice = useCompetition(initialChoice);
  const now = useClock(night.at);
  const rows = useMatchViews([...itemsOf(night, choice)].sort(byStart), night.at);
  const lastRows = useMatchViews(last ? itemsOf(last, choice) : NONE, night.at);
  const [focus, setFocus] = useState<{ key: string; index: number }>({ key: "", index: 0 });
  const { layer, open } = useMatchLayer({
    rows: [...rows, ...lastRows],
    now,
    today,
    player,
    onChanged: () => router.refresh(),
    onSeeMatches: () => {
      setPendingHref("/matches");
      router.push(`/matches?jour=${night.day}`);
    },
  });

  const bettable = rows.filter((r) => r.view.phase === "open");
  const todo = bettable.filter((r) => !r.view.pick);
  // Arrivé par « Faire mon premier prono » : on y va.
  const startPicks = useEffectEvent(() => {
    if (!takeWantedPicks()) return;
    if (todo.length > 0) open(todo[0].item.game.id, todo);
    // Les matchs de la nuit ont tous commencé : ceux du lendemain.
    else if (rows.length > 0) router.push(matchesOf(addDays(night.day, 1)));
  });
  useEffect(() => {
    const timer = setTimeout(startPicks, 250);
    return () => clearTimeout(timer);
  }, []);
  const going = rows.filter((r) => r.view.phase === "live" || r.view.phase === "closed");
  const mine = going.filter((r) => r.view.pick);
  const done = rows.filter(isPlayed);
  const over = rows.length > 0 && rows.every((r) => r.view.phase === "finished");
  const before = lastRows.filter(isPlayed);
  const results = before.length > 0 ? before : over ? done : [];
  const resultsDay = before.length > 0 ? last!.day : night.day;

  // « avant 20 h » ce soir, « demain » ou « samedi » sinon.
  const starts = (list: MatchRowData[], tonight: string) =>
    night.day === today
      ? `${tonight} ${hourLabel(list[0].item.game.startTimeUTC)}`
      : dayWord(night.day, today).toLowerCase();

  let featured: Featured | null = null;
  if (results.length > 0 && mine.length === 0) {
    const total = tally(results);
    featured = {
      key: "results",
      title:
        total.points > 0 ? (
          <NightPoints id={`${userId}:${resultsDay}`} total={total.points} rows={results} />
        ) : (
          "Aucun point"
        ),
      aside:
        total.counted < results.length
          ? `${plural(total.counted, "match compté", "matchs comptés")} sur ${results.length}`
          : `${plural(total.good, "bon prono", "bons pronos")} sur ${results.length}`,
      rows: [...results].sort((a, b) => (b.view.gain ?? -1) - (a.view.gain ?? -1)),
      action: "Voir tous les résultats",
      href: matchesOf(resultsDay),
    };
  } else if (todo.length > 0) {
    featured = {
      key: "todo",
      title: `${plural(todo.length, "prono")} à faire`,
      aside: starts(todo, "avant"),
      rows: todo,
      action: firstTime ? "Faire mon premier prono" : todo.length > 1 ? "Faire mes pronos" : "Faire mon prono",
    };
  } else if (going.length > 0) {
    const total = tally(mine);
    featured = {
      key: "live",
      title: "En direct",
      aside:
        total.counted > 0
          ? `${total.points > 0 ? `+${total.points} pts` : "0 pt"} pour le moment`
          : plural(going.length, "match", "matchs"),
      rows: [...mine, ...going.filter((r) => !r.view.pick)],
      action: "Voir les matchs",
      href: matchesOf(night.day),
    };
  } else if (bettable.length > 0) {
    featured = {
      key: "ready",
      title: "Tout est fait",
      aside: starts(bettable, "1er match à"),
      rows: bettable,
      action: "Voir mes matchs",
      href: matchesOf(night.day),
    };
  } else if (over) {
    // Tout est joué et je n'avais rien pronostiqué (page restée ouverte).
    featured = {
      key: "live",
      title: "C’est fini",
      aside: plural(rows.length, "match", "matchs"),
      rows,
      action: "Voir les matchs",
      href: matchesOf(night.day),
    };
  }

  const pile = featured?.rows.slice(0, featured.key === "todo" ? undefined : MAX_POSTERS) ?? [];
  const index = featured && focus.key === featured.key ? Math.min(focus.index, pile.length - 1) : 0;

  // Premier chiffre : ce qui n'est pas en vedette et compte le plus.
  const tonight = tally(done);
  let fact: ReactNode;
  if (featured?.key === "results" && todo.length > 0) {
    fact = (
      <Fact
        label={dayWord(night.day, today)}
        value={String(todo.length)}
        sub={todo.length > 1 ? "pronos à faire" : "prono à faire"}
        onPress={() => open(todo[0].item.game.id, todo)}
      />
    );
  } else if (featured?.key === "results" && bettable.length > 0) {
    fact = (
      <Fact
        label={dayWord(night.day, today)}
        value={String(bettable.length)}
        sub={bettable.length > 1 ? "pronos faits" : "prono fait"}
        href={matchesOf(night.day)}
      />
    );
  } else if (featured?.key !== "live" && mine.length > 0) {
    fact = (
      <Fact
        label="En direct"
        value={points(tally(mine).points)}
        sub={plural(mine.length, "match", "matchs")}
        href={matchesOf(night.day)}
      />
    );
  } else if (featured?.key !== "results" && tonight.counted > 0) {
    fact = (
      <Fact
        label={dayWord(night.day, today)}
        value={points(tonight.points)}
        sub={`${plural(tonight.good, "bon", "bons")} sur ${tonight.counted}`}
        href={matchesOf(night.day)}
      />
    );
  } else if (evening) {
    fact = (
      <Fact
        label={evening.label}
        value={points(evening.points)}
        sub={`${plural(evening.good, "bon", "bons")} sur ${evening.graded}`}
        href={matchesOf(evening.day)}
      />
    );
  } else {
    fact = <Fact label="Ta saison" value="0" sub="point pour l’instant" href="/profil" />;
  }

  return (
    <>
      {featured ? (
        <>
          <div className="flex min-h-[58px] items-center justify-between gap-3 whitespace-nowrap px-4">
            <h1 className="font-poster text-2xl leading-7">{featured.title}</h1>
            <span className="nudge text-[15px] leading-5 text-mute">{featured.aside}</span>
          </div>
          <Posters
            key={featured.key}
            rows={pile}
            index={index}
            today={today}
            onMove={(next) => setFocus({ key: featured.key, index: next })}
            onOpen={(k) => open(pile[k].item.game.id, [...pile.slice(k), ...pile.slice(0, k)])}
          />
          <div className="relative px-4 pt-3.5">
            {featured.href ? (
              <PendingLink href={featured.href} className="btn-main tap">
                {featured.action}
              </PendingLink>
            ) : (
              <button
                type="button"
                onClick={() => open(pile[index].item.game.id, [...pile.slice(index), ...pile.slice(0, index)])}
                className="btn-main tap"
              >
                {featured.action}
              </button>
            )}
          </div>
        </>
      ) : (
        <NoGame night={night} choice={choice} today={today} />
      )}
      {choice !== "tout" && (
        <button
          type="button"
          onClick={() => {
            setChoice("tout");
            router.refresh();
          }}
          className="mx-auto mt-2 block min-h-11 px-4 text-[15px] text-mute"
        >
          {choice === "nhl" ? "Tu suis seulement la NHL." : "Tu suis seulement la Ligue Magnus."}{" "}
          <span className="font-semibold text-ink underline underline-offset-4">Tout voir</span>
        </button>
      )}
      <section aria-label="Ma saison" className="mt-6 grid grid-cols-3 gap-3.5 px-4">
        {fact}
        {children}
      </section>
      {layer}
    </>
  );
}

// « +237 pts » : les chiffres roulent la première fois qu'on les voit.
function NightPoints({ id, total, rows }: { id: string; total: number; rows: MatchRowData[] }) {
  return (
    <span className="flex items-center">
      <span aria-hidden="true">+</span>
      <PointsCounter id={`nuit:${id}`} value={total} exactCount={rows.filter((r) => r.view.exact).length} />
      <span className="ml-2">pts</span>
    </span>
  );
}

function NoGame({ night, choice, today }: { night: MatchDay; choice: CompetitionChoice; today: string }) {
  const next =
    choice === "tout"
      ? ([night.nhl.nextDay, night.magnus.nextDay].filter((d): d is string => !!d).sort()[0] ?? null)
      : night[choice].nextDay;
  return (
    <div className="px-6 pb-4 pt-10 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- voir Crest.tsx */}
      <img src="/3d/palet.webp" alt="" width={150} height={150} className="reflect mx-auto h-[150px] w-[150px]" />
      <h1 className="font-poster mt-4 text-[25px] leading-[31px]">
        {night.day === today ? "Pas de match ce soir" : "Pas de match"}
      </h1>
      <p className="mx-auto mt-2 max-w-xs text-[17px] leading-[23px] text-soft">
        {next
          ? `La glace se repose. Prochain rendez-vous ${dayTitle(next)}.`
          : "La glace se repose. Les prochains matchs arrivent bientôt."}
      </p>
      {next && (
        <PendingLink href={`/matches?jour=${next}`} className="btn-main tap mt-6">
          Voir les matchs
        </PendingLink>
      )}
    </div>
  );
}
