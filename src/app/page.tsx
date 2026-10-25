import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import { getRegularSeasonStartDate } from "@/lib/nhl";
import { isMagnusGameId } from "@/lib/competition";
import TopBar from "@/components/TopBar";
import { getUnreadCount } from "@/lib/unreadCount";
import SeasonCountdown from "@/components/SeasonCountdown";
import Logo from "@/components/Logo";
import { RulesList } from "@/components/RulesCard";
import SocialLinks from "@/components/SocialLinks";
import TopPicksCarousel from "@/components/TopPicksCarousel";
import StoreReviewPrompt from "@/components/StoreReviewPrompt";
import CompetitionTag from "@/components/CompetitionTag";
import PointsCounter from "@/components/PointsCounter";
import { ActivitySection, CardSkeleton, ProgressSection, TonightSection } from "@/components/home/HomeSections";
import { getTopPicks } from "@/lib/topPicks";
import { matchDayKey } from "@/lib/gameDates";

// Accueil : tes points (en rouleaux), puis dans l'ordre ce qui compte le
// plus : la prochaine chose à faire (« Ce soir »), tes matchs en direct,
// ta dernière soirée et ta série, ta place, ce qui se passe chez tes potes,
// et les meilleurs pronos de la soirée.

export default async function Home() {
  void getUnreadCount();
  const supabase = await createClient();
  const user = await getCurrentUser();
  const now = new Date();
  const today = matchDayKey(now.toISOString());

  // Les points ne dépendent que de l'utilisateur : ses pronostics notés plus
  // ses picks Coupe Stanley / meilleur buteur (même total que le classement,
  // sans charger les pronostics de tous les joueurs). Ventilation NHL /
  // Magnus comme sur la page profil (voir isMagnusGameId).
  const [
    { data: profile },
    { data: predictions },
    { data: stanleyCupPick },
    { data: topScorerPick },
    seasonStartDate,
    topPicks,
    { count: predictionCount },
  ] = await Promise.all([
    user ? supabase.from("profiles").select("username").eq("id", user.id).single() : Promise.resolve({ data: null }),
    user
      ? supabase.from("predictions").select("game_id, points, is_exact_score").eq("user_id", user.id).not("points", "is", null)
      : Promise.resolve({ data: [] }),
    user
      ? supabase.from("stanley_cup_picks").select("points").eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    user
      ? supabase.from("top_scorer_picks").select("points").eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    getRegularSeasonStartDate().catch(() => null),
    user ? getTopPicks(supabase, now).catch(() => null) : Promise.resolve(null),
    user
      ? supabase.from("predictions").select("id", { count: "exact", head: true }).eq("user_id", user.id)
      : Promise.resolve({ count: null }),
  ]);

  // Compte créé avec Apple / Google sans pseudo encore choisi.
  if (user && !profile) redirect("/choisir-pseudo");

  const nhlPoints = (predictions ?? [])
    .filter((p) => !isMagnusGameId(p.game_id))
    .reduce((sum, p) => sum + (p.points ?? 0), 0);
  const magnusPoints = (predictions ?? [])
    .filter((p) => isMagnusGameId(p.game_id))
    .reduce((sum, p) => sum + (p.points ?? 0), 0);
  const exactCount = (predictions ?? []).filter((p) => p.is_exact_score).length;
  const totalPoints = nhlPoints + magnusPoints + (stanleyCupPick?.points ?? 0) + (topScorerPick?.points ?? 0);

  return (
    <div className="flex min-h-screen flex-col items-center gap-4 p-6 pt-28 pb-24">
      <TopBar />
      <div className="mb-2 text-center">
        <Logo size="lg" className="justify-center" />
        <p className="mt-2 text-neutral-400">Content de te revoir, {profile?.username ?? user?.email}</p>
      </div>

      {user && (
        <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-sky-900/40 bg-gradient-to-br from-sky-600/20 via-neutral-900 to-neutral-950 p-5 text-center shadow-xl shadow-black/30">
          <div className="pointer-events-none absolute -right-6 -top-6 text-8xl opacity-10">🏆</div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">Tes points</p>
          <p className="font-display text-6xl leading-none text-sky-400 drop-shadow-[0_0_18px_rgba(56,189,248,0.35)]">
            <PointsCounter id={`total:${user.id}`} value={totalPoints} exactCount={exactCount} tick showGain />
          </p>
          <div className="mt-4 flex items-center justify-center gap-3 border-t border-neutral-800/80 pt-3">
            <div className="flex flex-1 items-center justify-center gap-2">
              <CompetitionTag competition="nhl" />
              <span className="font-display text-2xl leading-none text-neutral-100">
                <PointsCounter id={`nhl:${user.id}`} value={nhlPoints} />
              </span>
            </div>
            <div className="h-8 w-px bg-neutral-800" />
            <div className="flex flex-1 items-center justify-center gap-2">
              <CompetitionTag competition="magnus" />
              <span className="font-display text-2xl leading-none text-neutral-100">
                <PointsCounter id={`magnus:${user.id}`} value={magnusPoints} />
              </span>
            </div>
          </div>
        </div>
      )}

      {user && (
        <>
          <Suspense fallback={<CardSkeleton height="h-28" />}>
            <TonightSection
              supabase={supabase}
              userId={user.id}
              today={today}
              now={now}
              firstTime={predictionCount === 0}
            />
          </Suspense>
          <Suspense fallback={<CardSkeleton height="h-40" />}>
            <ProgressSection supabase={supabase} userId={user.id} today={today} />
          </Suspense>
          <Suspense fallback={null}>
            <ActivitySection supabase={supabase} userId={user.id} now={now} />
          </Suspense>
        </>
      )}

      {/* Joueur fidèle : moment propice pour demander une note. */}
      {(predictions?.length ?? 0) >= 15 && <StoreReviewPrompt />}

      {topPicks && <TopPicksCarousel nightStart={topPicks.nightStart} picks={topPicks.picks} now={now} />}

      {seasonStartDate && <SeasonCountdown targetDate={seasonStartDate} />}

      <details className="group w-full max-w-md rounded-xl border border-neutral-800 bg-neutral-900 shadow-lg shadow-black/20">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-sky-400 [&::-webkit-details-marker]:hidden">
          Comment on gagne des points ?
          <span className="text-neutral-500 transition-transform group-open:rotate-180" aria-hidden="true">
            ⌄
          </span>
        </summary>
        <div className="px-4 pb-4">
          <RulesList />
        </div>
      </details>

      <SocialLinks />
    </div>
  );
}
