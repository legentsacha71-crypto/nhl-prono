import type { SupabaseClient } from "@supabase/supabase-js";
import TonightCard from "./TonightCard";
import LiveNowCard, { type LiveRow } from "./LiveNowCard";
import LastNightCard from "./LastNightCard";
import RankCard from "./RankCard";
import FriendsActivity from "./FriendsActivity";
import { loadDayStats, loadMatchDay } from "@/lib/matchDay";
import { goodStreak, lastNight, loadFriendsActivity, loadPlaces } from "@/lib/home";
import { isFinished, isLive, type Game } from "@/lib/gameDates";
import type { DayStat, MatchDay } from "@/lib/matchDayTypes";

// Sections de l'accueil chargées chacune de leur côté : la page s'affiche
// tout de suite avec les points, et chaque section apparaît dès que ses
// données sont prêtes (voir les <Suspense> de src/app/page.tsx).

type Props = { supabase: SupabaseClient; userId: string; today: string };

// Emplacement réservé pendant le chargement d'une section.
export function CardSkeleton({ height }: { height: string }) {
  return <div className={`w-full max-w-md animate-pulse rounded-2xl bg-neutral-900 ${height}`} aria-hidden="true" />;
}

// « Ce soir » : les matchs du jour de match par défaut de la page Matchs
// (aujourd'hui s'il reste des matchs, sinon le prochain jour où l'on parie).
function tonight(day: MatchDay, now: number) {
  const games: Game[] = [...day.nhl.games, ...day.magnus.games];
  const predictions = { ...day.nhl.predictions, ...day.magnus.predictions };
  const open = games.filter(
    (g) => !g.isProvisional && !isLive(g) && !isFinished(g) && Date.parse(g.startTimeUTC) > now,
  );
  return {
    games: games.length,
    open: open.length,
    predicted: games.filter((g) => predictions[g.id]).length,
    openPredicted: open.filter((g) => predictions[g.id]).length,
    firstStart: open.map((g) => g.startTimeUTC).sort()[0] ?? null,
  };
}

// Matchs en cours où le joueur a un prono, pour « En direct ».
function liveRows(day: MatchDay): LiveRow[] {
  const rows: LiveRow[] = [];
  for (const league of [day.nhl, day.magnus]) {
    for (const g of league.games) {
      const p = league.predictions[g.id];
      const s = league.stakes[g.id];
      if (!isLive(g) || !p || !s) continue;
      rows.push({
        gameId: g.id,
        homeAbbrev: g.homeTeam.abbrev,
        awayAbbrev: g.awayTeam.abbrev,
        initialHome: g.scoreUnavailable ? null : (g.homeTeam.score ?? 0),
        initialAway: g.scoreUnavailable ? null : (g.awayTeam.score ?? 0),
        predictedHome: p.home_score,
        predictedAway: p.away_score,
        basePoints: s.basePoints,
        bonus: s.bonus,
        boosted: p.boosted,
      });
    }
  }
  return rows;
}

export async function TonightSection({
  supabase,
  userId,
  today,
  now,
  firstTime,
}: Props & { now: Date; firstTime: boolean }) {
  const day = await loadMatchDay({ supabase, userId, day: null, today }).catch(() => null);
  if (!day) return null;
  const night = tonight(day, now.getTime());
  const live = liveRows(day);
  return (
    <>
      {night.games > 0 && (
        <TonightCard
          dayKey={day.day}
          today={today}
          games={night.games}
          open={night.open}
          predicted={night.predicted}
          openPredicted={night.openPredicted}
          firstStart={night.firstStart}
          firstTime={firstTime}
        />
      )}
      {live.length > 0 && <LiveNowCard rows={live} dayKey={day.day} />}
    </>
  );
}

export async function ProgressSection({ supabase, userId, today }: Props) {
  const [stats, places] = await Promise.all([
    loadDayStats(supabase, userId).catch((): Record<string, DayStat> => ({})),
    loadPlaces(supabase, userId).catch(() => null),
  ]);
  const yesterday = lastNight(today);
  return (
    <>
      <LastNightCard dayKey={yesterday} stat={stats[yesterday]} streak={goodStreak(stats, today)} />
      {places && <RankCard general={places.general} leagues={places.leagues} />}
    </>
  );
}

export async function ActivitySection({ supabase, userId, now }: Omit<Props, "today"> & { now: Date }) {
  const items = await loadFriendsActivity(supabase, userId).catch(() => []);
  return <FriendsActivity items={items} now={now} />;
}
