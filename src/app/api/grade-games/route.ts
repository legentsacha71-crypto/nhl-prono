import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { getGameResult, type GameResult } from "@/lib/gameResults";
import { isMagnusGameId } from "@/lib/competition";
import {
  getTeamStats as getNhlTeamStats,
  getLeagueAverageGoals as getNhlLeagueAverageGoals,
} from "@/lib/nhlStats";
import {
  getTeamStats as getMagnusTeamStats,
  getLeagueAverageGoals as getMagnusLeagueAverageGoals,
} from "@/lib/magnusStats";
import {
  expectedGoals,
  scoreProbabilityGrid,
  calculatePointsBreakdown,
} from "@/lib/scoring";
import { sendPushToUser } from "@/lib/push";
import { exactEventBody } from "@/lib/leagueChat";
import {
  findOvertakes,
  leaguesOf,
  snapshotLeagues,
  type LeagueInfo,
  type LeagueSnapshot,
} from "@/lib/leagueMoves";
import { parisClock, parisTodayStart } from "@/lib/rankingWeek";
import type { SupabaseClient } from "@supabase/supabase-js";

// Notif « tu t'es fait doubler » : le message commence par cet emoji, ce qui
// sert aussi à n'en envoyer qu'une par jour et par joueur.
const OVERTAKE_PREFIX = "😤";

// Compare les classements des ligues d'avant la notation à ceux d'après, et
// prévient chaque joueur dépassé (cloche + notif), une fois par jour au plus.
async function notifyOvertakes(
  supabase: SupabaseClient,
  leagues: LeagueInfo[],
  before: LeagueSnapshot,
): Promise<number> {
  const after = await snapshotLeagues(supabase, leagues);
  const todayStart = parisTodayStart().toISOString();
  const done = new Set<string>();
  for (const overtake of findOvertakes(leagues, before, after)) {
    if (done.has(overtake.userId)) continue;
    done.add(overtake.userId);
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", overtake.userId)
      .like("message", `${OVERTAKE_PREFIX}%`)
      .gte("created_at", todayStart);
    if ((count ?? 0) > 0) continue;
    const text = `${overtake.byUsername} t'est passé devant dans ${overtake.where}.`;
    await supabase.from("notifications").insert({ user_id: overtake.userId, message: `${OVERTAKE_PREFIX} ${text}` });
    await sendPushToUser(
      overtake.userId,
      { title: "😤 Tu t'es fait doubler", body: text, url: `/leagues/${overtake.leagueId}` },
      "leagues",
    );
  }
  return done.size;
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const supabase = createAdminClient();

  // Seuls les matchs commencés depuis au moins 90 min peuvent être finis :
  // inutile d'interroger les API pour les pronos des matchs à venir. Ça
  // évite surtout la limite de 1000 lignes par requête de Supabase, qui
  // aurait fait oublier des matchs terminés une fois la saison NHL remplie
  // de pronos sur des matchs futurs.
  const playedBefore = new Date(Date.now() - 90 * 60 * 1000).toISOString();
  const { data: ungraded, error } = await supabase
    .from("predictions")
    .select("game_id")
    .is("points", null)
    .or(`game_start_time.is.null,game_start_time.lt.${playedBefore}`);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const gameIds = [...new Set((ungraded ?? []).map((p) => p.game_id))];

  // Rien à noter (la plupart des passages, toutes les 5 min) : on s'arrête
  // avant de charger les stats des deux compétitions, pour ne pas consommer
  // de temps de calcul sur Vercel.
  if (gameIds.length === 0) {
    return NextResponse.json({ gradedGames: 0, gradedPredictions: 0, overtakes: 0 });
  }

  // NHL et Ligue Magnus ont chacune leur propre source de stats d'équipe :
  // on charge les deux une seule fois en parallèle, puis on choisit la
  // bonne paire stats/moyenne pour chaque match selon sa compétition (voir
  // isMagnusGameId). getGameResult (gameResults.ts) fait le même dispatch
  // côté résultat de match.
  const [nhlStats, magnusStats] = await Promise.all([
    getNhlTeamStats(),
    getMagnusTeamStats(),
  ]);
  const nhlLeagueAvg = getNhlLeagueAverageGoals(nhlStats);
  const magnusLeagueAvg = getMagnusLeagueAverageGoals(magnusStats);

  let gradedGames = 0;
  let gradedPredictions = 0;

  // Ligues de chaque joueur, chargées une fois par passage : un score exact
  // y est annoncé dans le chat (voir leagueChat.ts).
  const leaguesByUser = new Map<string, string[]>();
  async function userLeagueIds(userId: string): Promise<string[]> {
    const cached = leaguesByUser.get(userId);
    if (cached) return cached;
    const { data } = await supabase
      .from("league_members")
      .select("league_id")
      .eq("user_id", userId);
    const ids = (data ?? []).map((row) => row.league_id as string);
    leaguesByUser.set(userId, ids);
    return ids;
  }

  // Matchs terminés, cherchés avant toute notation.
  const finished = new Map<number, GameResult>();
  for (const gameId of gameIds) {
    try {
      const result = await getGameResult(gameId);
      if (result.isFinal) finished.set(gameId, result);
    } catch (err) {
      console.error(`Erreur lors de la lecture du match ${gameId}:`, err);
    }
  }

  // « Tu t'es fait doubler » : classements des ligues concernées juste avant
  // la notation. Seulement de 9 h à 23 h, heure de Paris : les mouvements de
  // la nuit sont racontés par le récap du matin.
  const { hour } = parisClock();
  let overtakeLeagues: LeagueInfo[] = [];
  let rankingsBefore: LeagueSnapshot | null = null;
  if (hour >= 9 && hour < 23 && finished.size > 0) {
    try {
      const { data: rows } = await supabase
        .from("predictions")
        .select("user_id")
        .in("game_id", [...finished.keys()])
        .is("points", null);
      overtakeLeagues = await leaguesOf(supabase, [...new Set((rows ?? []).map((r) => r.user_id as string))]);
      if (overtakeLeagues.length > 0) rankingsBefore = await snapshotLeagues(supabase, overtakeLeagues);
    } catch (err) {
      console.error("Classements des ligues avant notation :", err);
    }
  }

  for (const [gameId, result] of finished) {
    try {

      const isMagnus = isMagnusGameId(gameId);
      const stats = isMagnus ? magnusStats : nhlStats;
      const leagueAvg = isMagnus ? magnusLeagueAvg : nhlLeagueAvg;

      const homeStats = stats.get(result.homeAbbrev);
      const awayStats = stats.get(result.awayAbbrev);
      if (!homeStats || !awayStats) continue;

      const { lambdaHome, lambdaAway } = expectedGoals(
        homeStats,
        awayStats,
        leagueAvg,
      );
      // Stats inexploitables (ex. 0 match joué et pas d'historique) : on
      // laisse le match non noté pour un prochain passage plutôt que
      // d'enregistrer et d'annoncer des points NaN.
      if (!Number.isFinite(lambdaHome) || !Number.isFinite(lambdaAway)) {
        console.error(`Stats d'équipe inexploitables pour le match ${gameId}`);
        continue;
      }
      const grid = scoreProbabilityGrid(lambdaHome, lambdaAway);

      const { data: predictions, error: predError } = await supabase
        .from("predictions")
        .select("id, user_id, away_score, home_score, boosted")
        .eq("game_id", gameId)
        .is("points", null);

      if (predError || !predictions) continue;

      for (const prediction of predictions) {
        const { basePoints, bonus } = calculatePointsBreakdown({
          predictedHome: prediction.home_score,
          predictedAway: prediction.away_score,
          actualHome: result.regulationHomeScore,
          actualAway: result.regulationAwayScore,
          grid,
        });
        const points = (basePoints + bonus) * (prediction.boosted ? 2 : 1);
        const isExactScore =
          prediction.home_score === result.regulationHomeScore &&
          prediction.away_score === result.regulationAwayScore;

        // base_points / bonus_points : détail avant boost x2, pour que
        // l'appli affiche "45 + 10" plutôt que la seule somme.
        // `.is("points", null)` : si un autre passage (le cron Supabase et
        // celui de GitHub peuvent se chevaucher) vient de noter ce pronostic,
        // la mise à jour ne touche aucune ligne et on n'envoie pas une
        // seconde notification.
        const { data: updated, error: updateError } = await supabase
          .from("predictions")
          .update({
            points,
            base_points: basePoints,
            bonus_points: bonus,
            is_exact_score: isExactScore,
          })
          .eq("id", prediction.id)
          .is("points", null)
          .select("id");
        if (updateError) {
          console.error(
            `Erreur d'enregistrement des points (pronostic ${prediction.id}) :`,
            updateError.message,
          );
          continue;
        }
        if (!updated || updated.length === 0) continue;

        const details: string[] = [];
        if (bonus > 0) {
          details.push(`${basePoints} + ${bonus} de bonus score exact 🎯`);
        }
        if (prediction.boosted) details.push("boost x2 🔥");
        const suffix = details.length > 0 ? ` (${details.join(", ")})` : "";

        await supabase.from("notifications").insert({
          user_id: prediction.user_id,
          message: `${result.homeAbbrev} – ${result.awayAbbrev} : tu as gagné ${points} points${suffix}.`,
        });

        // Notif push dédiée, en plus de la notif in-app ci-dessus, dès
        // qu'un pronostic tombe pile sur le score exact — best effort
        // (sendPushToUser ne fait jamais planter l'appelant, voir push.ts).
        if (isExactScore) {
          await sendPushToUser(prediction.user_id, {
            title: "WOOWW SCORE EXACT 🔥",
            body: `${result.homeAbbrev} – ${result.awayAbbrev} : ${prediction.home_score}-${prediction.away_score}, ${points} points !`,
            url: "/notifications",
          }, "results");

          // Annonce dans le chat de ses ligues — best effort aussi.
          const leagueIds = await userLeagueIds(prediction.user_id);
          if (leagueIds.length > 0) {
            const body = exactEventBody({
              gameId,
              homeAbbrev: result.homeAbbrev,
              awayAbbrev: result.awayAbbrev,
              homeScore: result.regulationHomeScore,
              awayScore: result.regulationAwayScore,
              points,
            });
            const { error: chatError } = await supabase.from("league_messages").insert(
              leagueIds.map((league_id) => ({
                league_id,
                user_id: prediction.user_id,
                body,
              })),
            );
            if (chatError) {
              console.error("Annonce du score exact dans les ligues :", chatError.message);
            }
          }
        }

        gradedPredictions++;
      }

      gradedGames++;
    } catch (err) {
      console.error(`Erreur lors du calcul du match ${gameId}:`, err);
    }
  }

  let overtakes = 0;
  if (rankingsBefore && gradedPredictions > 0) {
    try {
      overtakes = await notifyOvertakes(supabase, overtakeLeagues, rankingsBefore);
    } catch (err) {
      console.error("Notifs de dépassement :", err);
    }
  }

  return NextResponse.json({ gradedGames, gradedPredictions, overtakes });
}
