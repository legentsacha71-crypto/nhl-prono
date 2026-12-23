import { Suspense } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import BestPicks from "./BestPicks";
import Fact from "./Fact";
import FriendsActivity from "./FriendsActivity";
import HomeStage from "./HomeStage";
import { FactGhost } from "@/components/Ghosts";
import StoreReviewPrompt from "@/components/StoreReviewPrompt";
import { addDays, spokenDay } from "@/lib/gameDates";
import { lastEvening, loadFriendsActivity, loadPlaces, type Place } from "@/lib/home";
import { loadDayStats, loadMatchDay } from "@/lib/matchDay";
import type { DayStat, MatchDay } from "@/lib/matchDayTypes";
import { loadPlayer } from "@/lib/player";
import { ordinal } from "@/lib/playerPoints";
import { parisClock } from "@/lib/rankingWeek";
import { getTopPicks } from "@/lib/topPicks";
import type { CompetitionChoice } from "@/lib/competitionChoice";

// Morceaux de l'accueil chargés chacun de leur côté : l'affiche d'abord, puis
// ce qui l'entoure dès que c'est prêt (voir les <Suspense> de app/page.tsx).

type Props = { supabase: SupabaseClient; userId: string };

// Points d'une nuit montrés en vedette jusqu'à midi, le lendemain.
const RESULTS_UNTIL_HOUR = 12;
const FIDELITY = 15;

export async function Stage({
  supabase,
  userId,
  today,
  now,
  choice,
}: Props & { today: string; now: Date; choice: CompetitionChoice }) {
  const load = (day: string | null) => loadMatchDay({ supabase, userId, day, today, choice });
  const yesterday = addDays(today, -1);
  // Mes places se chargent en même temps que l'affiche, sans la retarder.
  const places = loadPlaces(supabase, userId, choice).catch(() => null);
  const stats = loadDayStats(supabase, userId).catch((): Record<string, DayStat> => ({}));
  const next = load(null);
  // La nuit qui vient de finir : la veille le matin, ou aujourd'hui quand il
  // ne reste plus rien à y jouer. Seulement si j'y ai fait des pronos.
  const last: Promise<MatchDay | null> = stats
    .then(async (s) => {
      if (s[today]?.count) return (await next).day === today ? null : load(today);
      return s[yesterday]?.count && parisClock(now).hour < RESULTS_UNTIL_HOUR ? load(yesterday) : null;
    })
    .catch(() => null);

  const [night, lastNight, dayStats, player] = await Promise.all([next, last, stats, loadPlayer(supabase, userId)]);
  const days = Object.values(dayStats);
  // Joueur fidèle : moment propice pour demander une note.
  const loyal = days.reduce((sum, d) => sum + d.graded, 0) >= FIDELITY;

  return (
    <>
      <HomeStage
        choice={choice}
        today={spokenDay(now)}
        night={night}
        last={lastNight}
        evening={lastEvening(dayStats, today, now)}
        firstTime={days.length === 0}
        player={player}
        userId={userId}
      >
        <Suspense
          fallback={
            <>
              <FactGhost />
              <FactGhost />
            </>
          }
        >
          <Places loading={places} />
        </Suspense>
      </HomeStage>
      {loyal && <StoreReviewPrompt />}
    </>
  );
}

// « sur 228 joueurs », ou le mouvement depuis hier.
function placeNote({ total, change }: Place, among: string): string {
  if (change === 0) return `sur ${total} ${among}`;
  return `${change > 0 ? "+" : "−"}${Math.abs(change)} depuis hier`;
}

async function Places({ loading }: { loading: Promise<Awaited<ReturnType<typeof loadPlaces>> | null> }) {
  const places = await loading;
  const general = places?.general;
  const league = places?.league;
  return (
    <>
      <Fact
        label="Classement"
        value={general?.rank ? ordinal(general.rank) : "–"}
        sub={!general ? "voir tout le monde" : general.rank ? placeNote(general, "joueurs") : "pas encore de points"}
        href="/ranking"
      />
      {!league ? (
        <Fact label="Ma ligue" value="+" sub="crée la tienne" href="/leagues" />
      ) : league.total === 1 ? (
        <Fact label={league.name} value="+" sub="invite tes potes" href={`/leagues/${league.id}`} />
      ) : (
        <Fact
          label={league.name}
          value={league.rank ? ordinal(league.rank) : "–"}
          sub={league.rank ? placeNote(league, "potes") : "pas encore de points"}
          href={`/leagues/${league.id}`}
        />
      )}
    </>
  );
}

export async function Activity({ supabase, userId, now }: Props & { now: Date }) {
  return <FriendsActivity items={await loadFriendsActivity(supabase, userId).catch(() => [])} now={now} />;
}

export async function Best({ supabase, now }: { supabase: SupabaseClient; now: Date }) {
  const top = await getTopPicks(supabase, now).catch(() => null);
  return top && <BestPicks nightStart={top.nightStart} picks={top.picks} now={now} />;
}
