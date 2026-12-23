"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { authErrorText } from "@/lib/authErrors";
import { USERNAME_MAX, USERNAME_MIN, escapeLike } from "@/lib/username";

// Ce qui revient au formulaire : l'erreur, et ce qui était déjà tapé (sauf le
// mot de passe).
export type LoginState = { error?: string; email?: string };
export type SignupState = LoginState & {
  username?: string;
  // Compte créé : adresse où le lien d'activation est parti.
  sentTo?: string;
};

export async function login(_: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: authErrorText(error), email };

  // Pas encore un seul prono (souvent : première connexion après
  // l'inscription) : écran de bienvenue qui l'amène vers les matchs.
  const { count } = await supabase
    .from("predictions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", data.user.id);

  redirect(count === 0 ? "/bienvenue" : "/");
}

export async function signup(_: SignupState, formData: FormData): Promise<SignupState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const username = String(formData.get("username") ?? "").trim();
  const refuse = (error: string): SignupState => ({ error, email, username });

  if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    return refuse(`Le pseudo doit faire entre ${USERNAME_MIN} et ${USERNAME_MAX} caractères.`);
  }

  // La contrainte d'unicité en base est sensible à la casse : sans ce
  // contrôle, "sacha" pouvait s'inscrire alors que "Sacha" existait déjà
  // (sosies dans le classement, recherche d'amis ambiguë). Même règle que le
  // changement de pseudo (updateUsername). Client admin : pas encore de
  // session à ce stade.
  const admin = createAdminClient();
  const { data: taken } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", escapeLike(username))
    .limit(1);
  if (taken && taken.length > 0) return refuse("Ce pseudo est déjà pris, choisis-en un autre.");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return refuse(authErrorText(error));
  // Adresse déjà inscrite : Supabase ne le dit pas, mais renvoie un compte
  // sans identité.
  if (!data.user || data.user.identities?.length === 0) {
    return refuse("Impossible de créer ce compte. Tu en as peut-être déjà un\u00a0: essaie de te connecter.");
  }

  // À ce stade, si la confirmation par email est activée, il n'y a pas encore
  // de session active : on doit passer par le client admin (qui ignore les
  // règles RLS) pour créer la ligne de profil associée au nouvel utilisateur.
  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: data.user.id, username });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return refuse(
      profileError.code === "23505"
        ? "Ce pseudo est déjà pris, choisis-en un autre."
        : "Ça n’a pas marché, réessaie dans un instant.",
    );
  }

  if (data.session) redirect("/bienvenue");
  return { sentTo: email };
}

export async function signout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
