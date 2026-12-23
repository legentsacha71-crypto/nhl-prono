"use client";

import { useActionState, type ReactNode } from "react";
import Link from "next/link";
import { Lock, Mail, User } from "lucide-react";
import { signup, type SignupState } from "@/app/login/actions";
import SubmitButton from "@/components/SubmitButton";
import { Field, FormError, PasswordField, withNetworkError } from "@/components/auth/Fields";
import { USERNAME_MAX, USERNAME_MIN } from "@/lib/username";

const send = withNetworkError(signup);

// `children` : ce qui précède le formulaire, et disparaît une fois le compte
// créé.
export default function SignupForm({ initial, children }: { initial: SignupState; children: ReactNode }) {
  const [state, action] = useActionState(send, initial);
  if (state.sentTo) return <LinkSent to={state.sentTo} />;
  return (
    <>
      {children}
      <form action={action} className="space-y-3">
        <Field
          icon={User}
          label="Pseudo"
          name="username"
          autoComplete="nickname"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={USERNAME_MIN}
          maxLength={USERNAME_MAX}
          defaultValue={state.username}
        />
        <Field
          icon={Mail}
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.email}
        />
        <PasswordField
          icon={Lock}
          label="Mot de passe (6 caractères min.)"
          name="password"
          autoComplete="new-password"
          minLength={6}
        />
        <FormError>{state.error}</FormError>
        <SubmitButton className="btn-main tap !mt-4" pendingText="Un instant…">
          Créer mon compte
        </SubmitButton>
      </form>
      <Link href="/login" className="mt-2 grid h-11 place-items-center text-base text-soft">
        <span>
          Déjà un compte&nbsp;? <span className="font-semibold text-ink underline underline-offset-4">Me connecter</span>
        </span>
      </Link>
    </>
  );
}

// Le compte existe, mais s'active depuis la boîte mail.
export function LinkSent({ to }: { to: string }) {
  return (
    <div role="status" className="text-center">
      <span
        className="relief mx-auto grid h-14 w-14 place-items-center rounded-[18px]"
        style={{ background: "linear-gradient(180deg, #343842, #17191e)" }}
      >
        <Mail size={26} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <h1 className="font-poster mt-4 text-[25px] leading-[31px]">Regarde tes e-mails</h1>
      <p className="mb-6 mt-2 text-balance text-[17px] leading-[23px] text-soft">
        On a envoyé un lien à <span className="break-words font-semibold text-ink">{to}</span>.{" "}
        <span className="whitespace-nowrap">Ouvre-le</span> pour activer ton compte, puis reviens ici.
      </p>
      <Link href="/login" className="btn-main tap">
        C’est fait, me connecter
      </Link>
      <p className="mt-4 text-[15px] leading-5 text-mute">Rien reçu&nbsp;? Regarde dans tes indésirables.</p>
    </div>
  );
}
