"use server";

import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { sendPushToUser } from "@/lib/push";
import { isMagnusGameId } from "@/lib/competition";
import {
  EXACT_EVENT_PREFIX,
  MESSAGE_COLUMNS,
  MESSAGE_MAX_LENGTH,
  isReservedBody,
  pronoShareBody,
  pronoText,
  toChatMessage,
  type ChatMessage,
} from "@/lib/leagueChat";

// Pas de nouvelle notif tant que la conversation est déjà lancée : seul le
// premier message après un silence de quelques minutes prévient la ligue.
const PUSH_QUIET_MS = 3 * 60 * 1000;

// Publie un message dans le chat d'une ligue et, si la conversation était
// calme, prévient les autres membres. `pushText` : texte de la notif.
async function postToLeague(
  supabase: SupabaseClient,
  userId: string,
  leagueId: string,
  body: string,
  pushText: (message: ChatMessage) => string,
): Promise<ChatMessage> {
  const { data: previous } = await supabase
    .from("league_messages")
    .select("created_at")
    .eq("league_id", leagueId)
    .not("body", "like", `${EXACT_EVENT_PREFIX}%`)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("league_messages")
    .insert({ league_id: leagueId, user_id: userId, body })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? "Message non envoyé.");

  const message = toChatMessage(data as unknown as Parameters<typeof toChatMessage>[0]);

  const quiet = !previous || Date.now() - Date.parse(previous.created_at) > PUSH_QUIET_MS;
  if (quiet) {
    // Après la réponse : l'envoi des notifs ne retarde pas l'affichage du
    // message, et un échec ne l'empêche pas (sendPushToUser ne lève jamais).
    after(async () => {
      const admin = createAdminClient();
      const [{ data: league }, { data: members }] = await Promise.all([
        admin.from("leagues").select("name").eq("id", leagueId).single(),
        admin.from("league_members").select("user_id").eq("league_id", leagueId).neq("user_id", userId),
      ]);
      await Promise.all(
        (members ?? []).map((m) =>
          sendPushToUser(
            m.user_id,
            {
              title: `💬 ${league?.name ?? "Ta ligue"}`,
              body: `${message.username} : ${pushText(message)}`,
              url: `/leagues/${leagueId}?tab=chat`,
            },
            "chat",
          ),
        ),
      );
    });
  }

  return message;
}

export async function sendMessage(leagueId: string, rawBody: string): Promise<ChatMessage> {
  const body = rawBody.trim().slice(0, MESSAGE_MAX_LENGTH);
  if (!body) throw new Error("Message vide.");
  // Réservé aux messages créés par l'appli (score exact, prono partagé).
  if (isReservedBody(body)) throw new Error("Message invalide.");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Non connecté.");

  return postToLeague(supabase, user.id, leagueId, body, () =>
    body.length > 120 ? `${body.slice(0, 119)}…` : body,
  );
}

// Partage d'un prono du joueur dans le chat d'une de ses ligues (page
// Matchs). Le score vient de son vrai pronostic ; les équipes, de la carte
// du match.
export async function sharePrediction(
  leagueId: string,
  game: { gameId: number; homeAbbrev: string; awayAbbrev: string },
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Connecte-toi pour partager." };

  const { data: prediction } = await supabase
    .from("predictions")
    .select("home_score, away_score, game_start_time")
    .eq("user_id", user.id)
    .eq("game_id", game.gameId)
    .maybeSingle();
  if (!prediction) return { error: "Pas de prono sur ce match." };

  const prono = {
    gameId: game.gameId,
    league: isMagnusGameId(game.gameId) ? ("magnus" as const) : ("nhl" as const),
    homeAbbrev: String(game.homeAbbrev).slice(0, 5),
    awayAbbrev: String(game.awayAbbrev).slice(0, 5),
    homeScore: prediction.home_score as number,
    awayScore: prediction.away_score as number,
    startTime: (prediction.game_start_time as string | null) ?? new Date().toISOString(),
  };
  try {
    await postToLeague(supabase, user.id, leagueId, pronoShareBody(prono), () => pronoText(prono));
    return {};
  } catch {
    return { error: "Envoi impossible, réessaie." };
  }
}
