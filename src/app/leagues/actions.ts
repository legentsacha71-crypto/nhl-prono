"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { LEAGUE_NAME_MAX } from "@/lib/leagueName";
import { joinLeagueByCode } from "@/lib/joinLeague";

function generateInviteCode(): string {
  // Pas de 0/O ni 1/I pour éviter les confusions à la lecture.
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// Les actions renvoient l'erreur au lieu de la lancer : en production, Next.js
// masque le message d'une erreur lancée par une Server Action.
const FAILED = "Une erreur est survenue, réessaie plus tard.";

export async function createLeague(rawName: string): Promise<{ id?: string; error?: string }> {
  const name = rawName.trim().slice(0, LEAGUE_NAME_MAX);
  if (!name) return { error: "Donne-lui un nom." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi pour créer une ligue." };

  let league: { id: string } | null = null;
  for (let attempt = 0; attempt < 5 && !league; attempt++) {
    const code = generateInviteCode();
    const { data, error } = await supabase
      .from("leagues")
      .insert({ name, code, owner_id: user.id })
      .select("id")
      .single();

    if (!error) {
      league = data;
    } else if (error.code !== "23505") {
      // 23505 : code déjà pris, on en tire un autre.
      console.error("Création de ligue :", error.message);
      return { error: FAILED };
    }
  }
  if (!league) return { error: FAILED };

  const { error: memberError } = await supabase
    .from("league_members")
    .insert({ league_id: league.id, user_id: user.id });
  if (memberError) {
    console.error("Création de ligue (membre) :", memberError.message);
    return { error: FAILED };
  }

  revalidatePath("/leagues");
  return { id: league.id };
}

export async function joinLeague(code: string): Promise<{ id?: string; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi pour rejoindre une ligue." };

  const result = await joinLeagueByCode(supabase, user.id, code);
  if (!result.ok) return { error: result.error };
  if (result.alreadyMember) return { error: "Tu es déjà dans cette ligue." };

  revalidatePath("/leagues");
  return { id: result.leagueId };
}

// Suppression d'une ligue, réservée à son créateur : le chat, les membres
// puis la ligue elle-même (pas de suppression en cascade garantie, même
// ordre que la suppression de compte dans profil/actions.ts). Les autres
// membres sont prévenus par une notification.
export async function deleteLeague(leagueId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi." };

  const admin = createAdminClient();
  const { data: league } = await admin
    .from("leagues")
    .select("id, name, owner_id")
    .eq("id", leagueId)
    .single();
  if (!league || league.owner_id !== user.id) {
    return { error: "Seul le créateur de la ligue peut la supprimer." };
  }

  const { data: members } = await admin
    .from("league_members")
    .select("user_id")
    .eq("league_id", league.id)
    .neq("user_id", user.id);

  await admin.from("league_messages").delete().eq("league_id", league.id);
  await admin.from("league_members").delete().eq("league_id", league.id);
  const { error } = await admin.from("leagues").delete().eq("id", league.id);
  if (error) {
    console.error("Suppression de ligue :", error.message);
    return { error: FAILED };
  }

  if (members && members.length > 0) {
    await admin.from("notifications").insert(
      members.map((m) => ({
        user_id: m.user_id,
        message: `La ligue "${league.name}" a été supprimée par son créateur.`,
      })),
    );
  }

  // Pas de revalidatePath : il redessinerait la page de la ligue, qui
  // n'existe plus. Le téléphone passe à Mes ligues, toujours relue.
  return {};
}

// Renommer une ligue, réservé à son créateur.
export async function renameLeague(leagueId: string, rawName: string): Promise<{ error?: string }> {
  const name = rawName.trim().slice(0, LEAGUE_NAME_MAX);
  if (!name) return { error: "Donne-lui un nom." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Reconnecte-toi." };

  const admin = createAdminClient();
  const { data: league } = await admin
    .from("leagues")
    .select("owner_id")
    .eq("id", leagueId)
    .single();
  if (!league || league.owner_id !== user.id) {
    return { error: "Seul le créateur de la ligue peut la renommer." };
  }

  const { error } = await admin.from("leagues").update({ name }).eq("id", leagueId);
  if (error) {
    console.error("Renommer une ligue :", error.message);
    return { error: FAILED };
  }

  revalidatePath("/leagues");
  revalidatePath(`/leagues/${leagueId}`);
  return {};
}
