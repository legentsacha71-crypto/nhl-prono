"use client";

import { useActionState } from "react";
import { Lock, Mail } from "lucide-react";
import { login, type LoginState } from "@/app/login/actions";
import SubmitButton from "@/components/SubmitButton";
import { Field, FormError, PasswordField, withNetworkError } from "@/components/auth/Fields";

const send = withNetworkError(login);

// `initial` : erreur arrivée par l'adresse (retour de Google).
export default function LoginForm({ initial }: { initial: LoginState }) {
  const [state, action] = useActionState(send, initial);
  return (
    <form action={action} className="space-y-3">
      <Field
        icon={Mail}
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
      />
      <PasswordField icon={Lock} label="Mot de passe" name="password" autoComplete="current-password" minLength={6} />
      <FormError>{state.error}</FormError>
      <SubmitButton className="btn-main tap !mt-4" pendingText="Connexion…">
        Me connecter
      </SubmitButton>
    </form>
  );
}
