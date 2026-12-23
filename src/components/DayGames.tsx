"use client";

import { RotateCw } from "lucide-react";
import MatchCard from "@/app/matches/MatchCard";
import ShareDayButton from "@/components/ShareDayButton";
import type { ShareLeague } from "@/components/SharePronoButton";
import { pointsIfEndedNow, useLiveScores, type LiveBet } from "@/components/LivePoints";
import { useMatchDay } from "@/components/MatchDayProvider";
import { isFinished, isLive, type Game } from "@/lib/gameDates";
import { dayTitle, type CardPrediction, type League, type LeagueDay } from "@/lib/matchDayTypes";
import { dotStyle } from "@/components/TeamForm";
import type { FormGame } from "@/lib/teamFormTypes";

// Matchs du jour choisi pour une compétition (onglet « Matchs » de la page
// Matchs) : le bilan du jour en tête, les cartes de match, puis « Envoyer
// mes pronos à mes potes ».

function plural(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? "s" : ""}`;
}

// Message « Envoyer à mes potes » : les pronos du jour, avec les points des
// matchs terminés.
function shareText(league: League, dayKey: string, games: Game[], predictions: Record<number, CardPrediction>) {
  const lines: string[] = [];
  let total = 0;
  let allGraded = true;
  for (const game of games) {
    const p = predictions[game.id];
    if (!p) continue;
    const line = `${game.homeTeam.abbrev} ${p.home_score}-${p.away_score} ${game.awayTeam.abbrev}`;
    if (isFinished(game) && p.points !== null) {
      total += p.points;
      lines.push(p.is_exact_score ? `${line} 🎯 +${p.points}` : p.points > 0 ? `${line} ✅ +${p.points}` : `${line} ❌`);
    } else {
      allGraded = false;
      lines.push(line);
    }
  }
  if (lines.length === 0) return null;
  return [
    `🏒 Mes pronos ${league === "nhl" ? "NHL" : "Ligue Magnus"} du ${dayTitle(dayKey)} :`,
    ...lines,
    ...(allGraded ? [`Total : +${total} pts`] : []),
    "",
    "Viens jouer avec moi sur La Nuit Hockey 👇",
  ].join("\n");
}

// Bilan du jour : combien de pronos, les points déjà gagnés, et pendant les
// matchs, les points si les scores ne bougeaient plus.
function DaySummary({ data }: { data: LeagueDay }) {
  const scores = useLiveScores();
  const { games, predictions, stakes } = data;
  const predicted = games.filter((g) => predictions[g.id]);
  const graded = predicted.filter((g) => isFinished(g) && predictions[g.id].points !== null);
  const won = graded.reduce((sum, g) => sum + (predictions[g.id].points ?? 0), 0);
  const exacts = graded.filter((g) => predictions[g.id].is_exact_score).length;
  const open = games.filter((g) => !isLive(g) && !isFinished(g) && !g.isProvisional && !predictions[g.id]).length;

  let liveTotal: number | null = null;
  for (const g of predicted) {
    const s = stakes[g.id];
    if (!isLive(g) || !s) continue;
    const p = predictions[g.id];
    const bet: LiveBet = {
      gameId: g.id,
      initialHome: g.scoreUnavailable ? null : (g.homeTeam.score ?? 0),
      initialAway: g.scoreUnavailable ? null : (g.awayTeam.score ?? 0),
      predictedHome: p.home_score,
      predictedAway: p.away_score,
      basePoints: s.basePoints,
      bonus: s.bonus,
      boosted: p.boosted,
    };
    const result = pointsIfEndedNow(bet, scores[g.id]);
    if (result) liveTotal = (liveTotal ?? 0) + result.points;
  }

  if (predicted.length === 0) {
    if (open === 0) return null;
    return (
      <p className="rounded-xl border border-sky-800/60 bg-sky-950/40 px-4 py-3 text-center text-sm text-sky-100">
        🏒 {plural(open, "match")} à pronostiquer : à toi de jouer !
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-neutral-100">
            {plural(predicted.length, "prono")} sur {plural(games.length, "match")}
          </p>
          <p className="text-xs text-neutral-500">
            {open > 0
              ? `Encore ${plural(open, "match")} à pronostiquer`
              : graded.length < predicted.length
                ? "Résultats en attente"
                : exacts > 0
                  ? `Dont ${plural(exacts, "score exact")} 🎯`
                  : "Tous tes matchs sont notés"}
          </p>
        </div>
        {graded.length > 0 && (
          <p className={`font-display text-3xl leading-none ${won > 0 ? "text-emerald-400" : "text-neutral-500"}`}>
            +{won} <span className="text-base">pts</span>
          </p>
        )}
      </div>
      {liveTotal !== null && (
        <p className="mt-2 flex items-center gap-2 border-t border-neutral-800 pt-2 text-xs text-neutral-300">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
          </span>
          En direct : <span className="font-semibold text-emerald-300">+{liveTotal} pts</span> si les scores ne bougent plus
        </p>
      )}
    </div>
  );
}

// Légende, une fois en tête de liste, des pastilles de forme affichées sous
// chaque équipe (TeamForm).
function FormLegend() {
  const items = [
    { kind: "W", label: "victoire" },
    { kind: "L", label: "défaite" },
    { kind: "OTW", label: "prolongation" },
  ] as const;
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-neutral-500">
      <span>5 derniers matchs :</span>
      {items.map(({ kind, label }) => (
        <span key={kind} className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={dotStyle(kind)} aria-hidden="true" />
          {label}
        </span>
      ))}
    </p>
  );
}

function Skeleton() {
  return (
    <div className="space-y-3" aria-busy="true">
      <span className="sr-only">Chargement des matchs…</span>
      <div className="h-16 animate-pulse rounded-xl bg-neutral-900" />
      <div className="h-44 animate-pulse rounded-lg bg-neutral-900" />
      <div className="h-44 animate-pulse rounded-lg bg-neutral-900" />
    </div>
  );
}

export default function DayGames({
  league,
  form,
  leagues,
  isPremium,
  hidePremiumUpsell,
}: {
  league: League;
  form: Record<string, FormGame[]>;
  leagues: ShareLeague[];
  isPremium: boolean;
  hidePremiumUpsell: boolean;
}) {
  const { day, data, failed, select, retry } = useMatchDay();

  if (failed) {
    return (
      <div className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-900 p-4 text-center">
        <p className="text-sm text-neutral-400">Impossible de charger les matchs de ce jour.</p>
        <button
          type="button"
          onClick={retry}
          className="inline-flex items-center gap-1.5 rounded-full bg-neutral-800 px-4 py-2 text-sm font-semibold text-neutral-100 active:scale-[0.97]"
        >
          <RotateCw size={15} aria-hidden="true" /> Réessayer
        </button>
      </div>
    );
  }
  if (!data || data.day !== day) return <Skeleton />;

  const leagueDay = data[league];
  if (leagueDay.games.length === 0) {
    return (
      <div className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-900 p-4 text-center">
        <p className="text-sm text-neutral-400">{leagueDay.emptyMessage}</p>
        {leagueDay.nextDay && (
          <button
            type="button"
            onClick={() => select(leagueDay.nextDay!)}
            className="rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-neutral-950 transition-transform active:scale-[0.97]"
          >
            Voir les prochains matchs : {dayTitle(leagueDay.nextDay)}
          </button>
        )}
      </div>
    );
  }

  const text = shareText(league, day, leagueDay.games, leagueDay.predictions);
  return (
    <div className="space-y-3">
      <DaySummary data={leagueDay} />
      {leagueDay.games.some((g) => form[g.homeTeam.abbrev]?.length || form[g.awayTeam.abbrev]?.length) && <FormLegend />}
      <ul className="space-y-3">
        {leagueDay.games.map((game) => (
          <MatchCard
            key={game.id}
            game={game}
            league={league}
            dayKey={day}
            prediction={leagueDay.predictions[game.id]}
            winPoints={leagueDay.winPoints[game.id] ?? null}
            stakes={leagueDay.stakes[game.id] ?? null}
            form={form}
            leagues={leagues}
            friends={leagueDay.friends[game.id]}
            friendCount={leagueDay.friendCounts[game.id]}
            isPremium={isPremium}
            hidePremiumUpsell={hidePremiumUpsell}
          />
        ))}
      </ul>
      {text && (
        <ShareDayButton
          text={text}
          league={league}
          games={leagueDay.games
            .filter((g) => leagueDay.predictions[g.id])
            .map((g) => ({ id: g.id, home: g.homeTeam.abbrev, away: g.awayTeam.abbrev }))}
        />
      )}
    </div>
  );
}
