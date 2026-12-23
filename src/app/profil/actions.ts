"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { STANLEY_CUP_CANDIDATES } from "@/lib/nhlStanleyCup";
import { TOP_SCORER_CANDIDATES } from "@/lib/nhlScorers";
import { sendPushToUser } from "@/lib/push";
import { decodeFavoriteTeam, isValidFavoriteTeam } from "@/lib/favoriteTeam";
import { isPlayerId } from "@/lib/friends";
import { USERNAME_MAX, USERNAME_MIN, escapeLike } from "@/lib/username";

// Toutes les actions de cette page renvoient l'erreur au lieu de la lancer :
// en production, Next.js masque le message d'une erreur lancée par une Server
// Action, et le joueur ne saurait pas ce qui ne va pas.
const FAILED = "Une erreur est survenue, réessaie plus tard.";

export async function updateFavoriteTeam(favoriteTeam: string | null): Promise<{ error?: string }> {
  if (favoriteTeam) {
    const decoded = decodeFavoriteTeam(favoriteTeam);
    if (!decoded || !isValidFavoriteTeam(decoded.league, decoded.abbrev)) {
      return { error: "Équipe introuvable." };
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi pour choisir ton équipe." };

  const { error } = await supabase
    .from("profiles")
    .update({ favorite_team: favoriteTeam || null })
    .eq("id", user.id);
  if (error) {
    console.error("Équipe préférée :", error.message);
    return { error: FAILED };
  }

  revalidatePath("/profil");
  return {};
}

// La contrainte d'unicité en base est sensible à la casse ("Sacha" et "sacha"
// coexistent déjà) : on vérifie donc aussi sans tenir compte des majuscules,
// pour ne pas créer de sosies dans le classement et la recherche d'amis.
export async function updateUsername(
  formData: FormData,
): Promise<{ error?: string }> {
  const username = String(formData.get("username") ?? "").trim();

  if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    return {
      error: `Le pseudo doit faire entre ${USERNAME_MIN} et ${USERNAME_MAX} caractères.`,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Ta session a expiré\u00a0: reconnecte-toi." };
  }

  const { data: taken } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", escapeLike(username))
    .neq("id", user.id)
    .limit(1);

  if (taken && taken.length > 0) {
    return { error: "Ce pseudo est déjà pris, choisis-en un autre." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ username })
    .eq("id", user.id);

  if (error) {
    return {
      error:
        error.code === "23505"
          ? "Ce pseudo est déjà pris, choisis-en un autre."
          : "Impossible de changer le pseudo, réessaie.",
    };
  }

  revalidatePath("/", "layout");
  return {};
}

const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_SIZE = 3 * 1024 * 1024; // 3 Mo

export async function uploadAvatar(formData: FormData): Promise<{ error?: string }> {
  const file = formData.get("avatar") as File | null;

  if (!file || file.size === 0) {
    return { error: "Aucune image sélectionnée." };
  }

  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    return { error: "Format non supporté (JPG, PNG ou WebP)." };
  }

  if (file.size > MAX_AVATAR_SIZE) {
    return { error: "Image trop lourde (3 Mo maximum)." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Ta session a expiré\u00a0: reconnecte-toi." };
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${user.id}/avatar.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadError) {
    console.error("Photo de profil :", uploadError.message);
    return { error: FAILED };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("avatars").getPublicUrl(path);

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: `${publicUrl}?t=${Date.now()}` })
    .eq("id", user.id);

  if (updateError) {
    console.error("Photo de profil :", updateError.message);
    return { error: FAILED };
  }

  revalidatePath("/profil");
  return {};
}

const LOCKED = "Trop tard, les choix sont bloqués.";

export async function submitStanleyCupPick(teamAbbrev: string): Promise<{ error?: string }> {
  if (!STANLEY_CUP_CANDIDATES.some((c) => c.abbrev === teamAbbrev)) return { error: "Équipe introuvable." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi pour choisir." };

  const { data: season } = await supabase
    .from("stanley_cup_season")
    .select("lock_at, winner_team")
    .eq("id", 1)
    .single();
  if (!season || season.winner_team || new Date(season.lock_at) <= new Date()) return { error: LOCKED };

  const { error } = await supabase.from("stanley_cup_picks").upsert(
    {
      user_id: user.id,
      team_abbrev: teamAbbrev,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("Pari Coupe Stanley :", error.message);
    return { error: FAILED };
  }

  revalidatePath("/profil");
  return {};
}

export async function submitTopScorerPick(playerName: string): Promise<{ error?: string }> {
  if (!TOP_SCORER_CANDIDATES.some((c) => c.name === playerName)) return { error: "Joueur introuvable." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi pour choisir." };

  const { data: season } = await supabase
    .from("top_scorer_season")
    .select("lock_at, winner_player")
    .eq("id", 1)
    .single();
  if (!season || season.winner_player || new Date(season.lock_at) <= new Date()) return { error: LOCKED };

  const { error } = await supabase.from("top_scorer_picks").upsert(
    {
      user_id: user.id,
      player_name: playerName,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("Pari meilleur buteur :", error.message);
    return { error: FAILED };
  }

  revalidatePath("/profil");
  return {};
}

// Notification dans l'appli et sur le téléphone, envoyée une fois la réponse
// partie. C'est un « bonus » : si elle échoue, la demande ou l'amitié, déjà
// enregistrée, ne doit pas échouer.
async function notifyFriend(userId: string, title: string, message: string) {
  try {
    await createAdminClient().from("notifications").insert({ user_id: userId, message });
  } catch (error) {
    console.error("Échec de l'envoi de la notification d'ami :", error);
  }
  try {
    await sendPushToUser(userId, { title, body: message, url: "/amis" }, "friends");
  } catch (error) {
    console.error("Échec de l'envoi du push d'ami :", error);
  }
}

export async function sendFriendRequest(playerId: string): Promise<{ error?: string }> {
  if (!isPlayerId(playerId)) return { error: "Joueur introuvable." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi pour ajouter un ami." };
  if (playerId === user.id) return { error: "Tu ne peux pas t’ajouter toi-même." };

  const [{ data: target }, { data: existing }, { data: myProfile }] = await Promise.all([
    supabase.from("profiles").select("id").eq("id", playerId).maybeSingle(),
    supabase
      .from("friendships")
      .select("id, status")
      .or(
        `and(requester_id.eq.${user.id},addressee_id.eq.${playerId}),and(requester_id.eq.${playerId},addressee_id.eq.${user.id})`,
      )
      .maybeSingle(),
    supabase.from("profiles").select("username").eq("id", user.id).single(),
  ]);
  if (!target) return { error: "Joueur introuvable." };
  if (existing) {
    return { error: existing.status === "accepted" ? "Vous êtes déjà amis." : "Une demande est déjà en attente." };
  }

  const { error } = await supabase.from("friendships").insert({ requester_id: user.id, addressee_id: playerId });
  if (error) {
    console.error("Demande d'ami :", error.message);
    return { error: FAILED };
  }

  const name = myProfile?.username ?? "Un joueur";
  after(() => notifyFriend(playerId, "Nouvelle demande d'ami", `${name} t'a envoyé une demande d'ami.`));

  revalidatePath("/amis");
  revalidatePath("/profil/[id]", "page");
  return {};
}

export async function respondToFriendRequest(friendshipId: string, accept: boolean): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi pour répondre." };

  const { data: friendship } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id")
    .eq("id", friendshipId)
    .maybeSingle();
  if (!friendship || friendship.addressee_id !== user.id) return { error: "Cette demande n’existe plus." };

  if (accept) {
    // Indépendantes : en parallèle.
    const [{ error }, { data: myProfile }] = await Promise.all([
      supabase.from("friendships").update({ status: "accepted" }).eq("id", friendshipId),
      supabase.from("profiles").select("username").eq("id", user.id).single(),
    ]);
    if (error) {
      console.error("Demande d'ami acceptée :", error.message);
      return { error: FAILED };
    }
    const name = myProfile?.username ?? "Un joueur";
    after(() => notifyFriend(friendship.requester_id, "Demande d'ami acceptée", `${name} a accepté ta demande d'ami.`));
  } else {
    const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
    if (error) {
      console.error("Demande d'ami refusée :", error.message);
      return { error: FAILED };
    }
  }

  // Une demande se traite sur Mes amis, dans Notifications ou sur la page du
  // joueur : elle doit disparaître partout.
  revalidatePath("/amis");
  revalidatePath("/notifications");
  revalidatePath("/profil/[id]", "page");
  return {};
}

export async function removeFriend(friendshipId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi." };

  const { data: friendship } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id")
    .eq("id", friendshipId)
    .maybeSingle();
  if (!friendship || (friendship.requester_id !== user.id && friendship.addressee_id !== user.id)) {
    return { error: "Vous n’êtes déjà plus amis." };
  }

  const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
  if (error) {
    console.error("Ami retiré :", error.message);
    return { error: FAILED };
  }

  revalidatePath("/amis");
  revalidatePath("/profil/[id]", "page");
  return {};
}

// Suppression de compte (Guideline App Store 5.1.1(v) : l'app doit proposer
// une vraie suppression, pas juste une déconnexion). On utilise le client
// admin pour tout nettoyer nous-mêmes plutôt que de compter sur des
// contraintes ON DELETE CASCADE côté base (dont on n'est pas sûr) : mieux
// vaut une suppression explicite et vérifiable qu'un compte "supprimé" qui
// laisse des données orphelines derrière lui.
export async function deleteAccount() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Non connecté.");
  }

  const userId = user.id;
  const admin = createAdminClient();

  // Ligues dont l'utilisateur est propriétaire : soit on transfère la
  // propriété à un autre membre restant, soit (s'il était seul) on
  // supprime la ligue entièrement plutôt que de laisser un owner_id
  // pointant vers un compte qui n'existe plus.
  const { data: ownedLeagues } = await admin
    .from("leagues")
    .select("id")
    .eq("owner_id", userId);

  for (const league of ownedLeagues ?? []) {
    const { data: otherMember } = await admin
      .from("league_members")
      .select("user_id")
      .eq("league_id", league.id)
      .neq("user_id", userId)
      .limit(1)
      .maybeSingle();

    if (otherMember) {
      await admin
        .from("leagues")
        .update({ owner_id: otherMember.user_id })
        .eq("id", league.id);
    } else {
      await admin.from("league_messages").delete().eq("league_id", league.id);
      await admin.from("league_members").delete().eq("league_id", league.id);
      await admin.from("leagues").delete().eq("id", league.id);
    }
  }

  // Nettoyage de toutes les autres données personnelles rattachées au
  // compte, table par table (pas de suppression en cascade garantie).
  await Promise.all([
    admin.from("predictions").delete().eq("user_id", userId),
    admin.from("stanley_cup_picks").delete().eq("user_id", userId),
    admin.from("top_scorer_picks").delete().eq("user_id", userId),
    admin.from("league_messages").delete().eq("user_id", userId),
    admin.from("notifications").delete().eq("user_id", userId),
    admin
      .from("friendships")
      .delete()
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
    admin.from("league_members").delete().eq("user_id", userId),
  ]);

  // Suppression de la photo de profil dans le stockage (best effort : le
  // format exact du fichier n'est pas connu, on liste le dossier de
  // l'utilisateur et on retire tout ce qui s'y trouve).
  const { data: avatarFiles } = await admin.storage
    .from("avatars")
    .list(userId);
  if (avatarFiles && avatarFiles.length > 0) {
    await admin.storage
      .from("avatars")
      .remove(avatarFiles.map((f) => `${userId}/${f.name}`));
  }

  await admin.from("profiles").delete().eq("id", userId);

  const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);
  if (deleteUserError) {
    throw new Error(deleteUserError.message);
  }

  await supabase.auth.signOut();
  redirect("/login?message=Ton compte a été supprimé.");
}

