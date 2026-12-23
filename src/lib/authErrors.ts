// Refus de Supabase à la connexion ou à l'inscription, dits en français.
const WRONG_ADDRESS = "Cette adresse e-mail n’est pas valable.";
const MESSAGES: Record<string, string> = {
  invalid_credentials: "E-mail ou mot de passe incorrect.",
  email_not_confirmed: "Ton compte n’est pas encore activé\u00a0: ouvre le lien reçu par e-mail.",
  user_already_exists: "Un compte existe déjà avec cet e-mail\u00a0: connecte-toi.",
  email_exists: "Un compte existe déjà avec cet e-mail\u00a0: connecte-toi.",
  email_address_invalid: WRONG_ADDRESS,
  email_address_not_authorized: WRONG_ADDRESS,
  validation_failed: "Vérifie ton e-mail et ton mot de passe.",
  weak_password: "Mot de passe trop simple, choisis-en un autre.",
  user_banned: "Ce compte est bloqué.",
  over_request_rate_limit: "Trop d’essais\u00a0: attends quelques minutes.",
  over_email_send_rate_limit: "Trop d’e-mails envoyés\u00a0: réessaie un peu plus tard.",
};

export function authErrorText(error: { code?: string; message: string }): string {
  const text = MESSAGES[error.code ?? ""];
  if (!text) console.error("Connexion ou inscription refusée :", error.code, error.message);
  return text ?? "Ça n’a pas marché, réessaie dans un instant.";
}
