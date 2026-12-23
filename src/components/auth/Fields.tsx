"use client";

import { useState, type ComponentProps } from "react";
import { CircleAlert, Eye, EyeOff, type LucideIcon } from "lucide-react";
import { unstable_rethrow } from "next/navigation";

// Une ligne à remplir : son icône reste visible une fois le texte tapé.
export function Field({
  icon: Icon,
  label,
  className = "",
  ...input
}: { icon: LucideIcon; label: string } & ComponentProps<"input">) {
  return (
    <label className="relative block">
      <Icon
        size={20}
        strokeWidth={2.2}
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute"
      />
      <input aria-label={label} placeholder={label} required {...input} className={`field !pl-12 ${className}`} />
    </label>
  );
}

export function PasswordField(props: Omit<ComponentProps<typeof Field>, "type">) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative">
      <Field {...props} type={shown ? "text" : "password"} className="!pr-[52px]" />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? "Cacher le mot de passe" : "Afficher le mot de passe"}
        className="absolute right-[3px] top-[3px] grid h-11 w-11 place-items-center text-mute"
      >
        <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}

export function FormError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-2 text-base leading-[21px] text-alert">
      <CircleAlert size={19} strokeWidth={2.2} aria-hidden="true" className="mt-px flex-none" />
      {children}
    </p>
  );
}

// Envoi d'un formulaire : sans réseau, l'erreur se lit dans la page au lieu de
// la faire planter.
export function withNetworkError<S extends { error?: string }>(
  action: (state: S, formData: FormData) => Promise<S>,
): (state: S, formData: FormData) => Promise<S> {
  return async (state, formData) => {
    try {
      return await action(state, formData);
    } catch (error) {
      // Une redirection passe aussi par ici.
      unstable_rethrow(error);
      return { ...state, ...Object.fromEntries(textFields(formData)), error: "Pas de réseau, réessaie." };
    }
  };
}

// Ce qui était déjà tapé, sauf le mot de passe.
function textFields(formData: FormData): [string, string][] {
  return [...formData].flatMap(([key, value]) =>
    typeof value === "string" && !key.startsWith("$") && key !== "password" ? [[key, value] as [string, string]] : [],
  );
}
