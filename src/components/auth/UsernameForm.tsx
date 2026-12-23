"use client";

import { useActionState, useState } from "react";
import { User } from "lucide-react";
import { chooseUsername } from "@/app/choisir-pseudo/actions";
import SubmitButton from "@/components/SubmitButton";
import AuthFrame from "@/components/auth/AuthFrame";
import { Field, FormError, withNetworkError } from "@/components/auth/Fields";
import Puck from "@/components/relief/Puck";
import { USERNAME_MAX, USERNAME_MIN } from "@/lib/username";

const send = withNetworkError(chooseUsername);

// Le joueur est un palet : son initiale y apparaît dès qu'il la tape.
export default function UsernameForm() {
  const [state, action] = useActionState(send, {});
  const [name, setName] = useState("");
  const letter = [...name.trim()][0]?.toUpperCase() ?? "?";
  return (
    // Une nouvelle initiale, un nouveau palet qui tombe.
    <AuthFrame stage={<Puck key={letter} name={letter} size={124} eager className="reflect drop" />}>
      <h1 className="font-poster text-center text-[25px] leading-[31px]">Choisis ton pseudo</h1>
      <p className="mb-5 mt-2 text-balance text-center text-[17px] leading-[23px] text-soft">
        C’est le nom que verront tes potes au classement.
      </p>
      <form action={action} className="space-y-3">
        <Field
          icon={User}
          label="Ton pseudo"
          name="username"
          autoFocus
          autoComplete="nickname"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={USERNAME_MIN}
          maxLength={USERNAME_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <FormError>{state.error}</FormError>
        <SubmitButton className="btn-main tap !mt-4" pendingText="Un instant…">
          C’est parti
        </SubmitButton>
      </form>
    </AuthFrame>
  );
}
