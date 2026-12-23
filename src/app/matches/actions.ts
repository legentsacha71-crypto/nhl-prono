"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { getWeekKey } from "@/lib/week";
import { isMagnusGameId } from "@/lib/competition";
import { getOfficialStart } from "@/lib/gameStart";
import { MAX_PREDICTED_SCORE } from "@/lib/predictionRules";

// Heure de coup d'envoi qui sert au verrou : l'heure officielle (voir
// getOfficialStart), pas celle du formulaire, modifiable par le joueur. Si
// l'API NHL / Ligue Magnus ne répond pas, on se rabat sur l'heure du
// formulaire plutôt que de bloquer tous les pronostics ("Erreur") le temps
// de la panne. Renvoie null si la source dit que le match est verrouillé.
async function lockedStartTime(
  gameId: number,
  formData: FormData,
): Promise<string | null> {
  const official = await getOfficialStart(gameId);
  if (official.status === "open") return official.startTimeUTC;
  if (official.status === "closed") return null;
  return (formData.get("startTimeUTC") as string | null) ?? null;
}

// Enregistre un prono et renvoie l'heure d'enregistrement. La page n'est pas
// recalculée à chaque prono : le téléphone affiche déjà son choix (voir
// picks.ts), et le calendrier, les stats et les potes n'ont pas bougé.
export async function submitPrediction(formData: FormData): Promise<string> {
  const gameId = Number(formData.get("gameId"));
  const awayScore = Number(formData.get("awayScore"));
  const homeScore = Number(formData.get("homeScore"));

  if (
    !Number.isInteger(awayScore) ||
    !Number.isInteger(homeScore) ||
    awayScore < 0 ||
    homeScore < 0 ||
    awayScore > MAX_PREDICTED_SCORE ||
    homeScore > MAX_PREDICTED_SCORE
  ) {
    throw new Error("Scores invalides.");
  }

  const startTimeUTC = await lockedStartTime(gameId, formData);
  if (!startTimeUTC || new Date(startTimeUTC).getTime() <= Date.now()) {
    throw new Error("Ce match a déjà commencé, le pronostic est verrouillé.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Non connecté.");
  }

  // La contrainte d'unicité réelle en base porte sur (user_id, game_id,
  // competition) — pas seulement (user_id, game_id) — donc les deux doivent
  // être passés à `onConflict` pour que Postgres retrouve l'index, sans quoi
  // l'upsert échoue systématiquement avec "no unique or exclusion
  // constraint matching the ON CONFLICT specification" (même sur un tout
  // premier pronostic, avant même un vrai conflit).
  const savedAt = new Date().toISOString();
  const { error } = await supabase.from("predictions").upsert(
    {
      user_id: user.id,
      game_id: gameId,
      competition: isMagnusGameId(gameId) ? "magnus" : "nhl",
      away_score: awayScore,
      home_score: homeScore,
      game_start_time: startTimeUTC,
      updated_at: savedAt,
    },
    { onConflict: "user_id,game_id,competition" },
  );

  if (error) {
    throw new Error(error.message);
  }

  return savedAt;
}

// Boost x2 : réservé aux membres Premium (profiles.is_premium), un seul
// match boosté par semaine (semaine ISO calculée sur le début du match). Un
// nouveau boost remplace automatiquement celui de la même semaine plutôt que
// d'obliger l'utilisateur à d'abord le retirer manuellement.
export async function toggleBoost(formData: FormData) {
  const gameId = Number(formData.get("gameId"));

  const startTimeUTC = await lockedStartTime(gameId, formData);
  if (!startTimeUTC || new Date(startTimeUTC).getTime() <= Date.now()) {
    throw new Error("Ce match a déjà commencé, impossible de le booster.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Non connecté.");
  }

  // Les deux requêtes ne dépendent que de user.id / gameId, pas l'une de
  // l'autre : on les lance en parallèle plutôt qu'en série pour réduire la
  // latence perçue au clic.
  const [{ data: profile }, { data: current }] = await Promise.all([
    supabase.from("profiles").select("is_premium").eq("id", user.id).single(),
    supabase
      .from("predictions")
      .select("id, boosted")
      .eq("user_id", user.id)
      .eq("game_id", gameId)
      .maybeSingle(),
  ]);

  if (!profile?.is_premium) {
    throw new Error("Le boost x2 est réservé aux membres Premium.");
  }

  if (!current) {
    throw new Error("Fais d'abord ton pronostic avant de le booster.");
  }

  if (current.boosted) {
    const { error } = await supabase
      .from("predictions")
      .update({ boosted: false })
      .eq("id", current.id);

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/matches");
    return;
  }

  const weekKey = getWeekKey(startTimeUTC);

  const { data: activeBoosts } = await supabase
    .from("predictions")
    .select("id, game_start_time")
    .eq("user_id", user.id)
    .eq("boosted", true);

  const sameWeekBoost = (activeBoosts ?? []).find(
    (p) => p.game_start_time && getWeekKey(p.game_start_time) === weekKey,
  );

  if (sameWeekBoost) {
    const { error: unboostError } = await supabase
      .from("predictions")
      .update({ boosted: false })
      .eq("id", sameWeekBoost.id);

    if (unboostError) {
      throw new Error(unboostError.message);
    }
  }

  const { error } = await supabase
    .from("predictions")
    .update({ boosted: true })
    .eq("id", current.id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/matches");
}
