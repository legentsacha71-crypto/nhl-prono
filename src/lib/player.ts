import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

// Ce que les écrans de match ont besoin de savoir du joueur : ses ligues
// (partager un prono dans leur chat) et son accès au boost x2.

export type ShareLeague = { id: string; name: string };
export type PlayerContext = { leagues: ShareLeague[]; isPremium: boolean; hidePremiumUpsell: boolean };

export async function loadPlayer(supabase: SupabaseClient, userId: string | null): Promise<PlayerContext> {
  // App Android (Play Store) : pas d'achat intégré, donc pas d'upsell
  // Premium. L'appli charge ce site dans la WebView système ("; wv)").
  const userAgent = (await headers()).get("user-agent") ?? "";
  const hidePremiumUpsell = /Android/.test(userAgent) && /; wv\)/.test(userAgent);
  if (!userId) return { leagues: [], isPremium: false, hidePremiumUpsell };

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase.from("profiles").select("is_premium").eq("id", userId).single(),
    supabase.from("league_members").select("leagues(id, name)").eq("user_id", userId),
  ]);
  return {
    leagues: (memberships ?? [])
      .map((row) => row.leagues as unknown as ShareLeague | null)
      .filter((league): league is ShareLeague => !!league),
    isPremium: profile?.is_premium ?? false,
    hidePremiumUpsell,
  };
}
