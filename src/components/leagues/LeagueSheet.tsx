"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/BottomSheet";
import { createLeague, joinLeague } from "@/app/leagues/actions";
import { LEAGUE_NAME_MAX } from "@/lib/leagueName";
import { hapticSuccess } from "@/lib/native";
import { setPendingHref } from "@/lib/navigationPending";

export type SheetKind = "create" | "join";

const TEXTS = {
  create: {
    title: "Crée ta ligue",
    help: "Choisis un nom, tes potes le verront.",
    field: "Nom de ta ligue",
    action: "Créer la ligue",
  },
  join: {
    title: "Rejoins tes potes",
    help: "Demande-leur le code de la ligue.",
    field: "Code à 6 caractères",
    action: "Rejoindre",
  },
};

// On colle souvent tout le message d'invitation : le code en est extrait.
function codeFrom(text: string): string {
  const found = /rejoindre\/([a-z0-9]{6})\b/i.exec(text) ?? /code\s*:?\s*([a-z0-9]{6})\b/i.exec(text);
  return (found ? found[1] : text.replace(/[^a-z0-9]/gi, "").slice(0, 6)).toUpperCase();
}

// Créer une ligue, ou en rejoindre une avec son code.
export default function LeagueSheet({ kind, onClose }: { kind: SheetKind; onClose: () => void }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // C'est fait : la page de la ligue arrive.
  const [leaving, setLeaving] = useState(false);
  const busy = pending || leaving;
  const texts = TEXTS[kind];

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = value.trim();
    if (kind === "create" && !text) return setError("Donne-lui un nom.");
    if (kind === "join" && text.length < 6) return setError("Un code compte 6 caractères.");
    setError(null);
    startTransition(async () => {
      const result = await (kind === "create" ? createLeague(text) : joinLeague(text)).catch(() => ({
        id: undefined,
        error: "Pas de réseau, réessaie.",
      }));
      if (!result.id) {
        setError(result.error ?? "Une erreur est survenue, réessaie.");
        return;
      }
      void hapticSuccess();
      setLeaving(true);
      const href = `/leagues/${result.id}`;
      setPendingHref(href);
      // replace : la feuille ouverte a sa propre étape dans l'historique
      // (useBackCloses), la page de la ligue prend sa place.
      router.replace(href);
    });
  }

  return (
    <BottomSheet title={texts.title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="mb-[18px] text-[17px] leading-[23px] text-soft">{texts.help}</p>
        <input
          autoFocus
          type="text"
          value={value}
          onChange={(e) => {
            setValue(kind === "join" ? codeFrom(e.target.value) : e.target.value);
            setError(null);
          }}
          aria-label={texts.field}
          aria-invalid={error !== null}
          placeholder={texts.field}
          maxLength={kind === "create" ? LEAGUE_NAME_MAX : undefined}
          autoComplete="off"
          autoCapitalize={kind === "create" ? "sentences" : "characters"}
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          className={`field !h-14 !text-[19px] font-semibold ${kind === "join" ? "tracking-[0.08em] placeholder:tracking-normal" : ""}`}
        />
        <p role="alert" className="mx-0.5 mb-[13px] mt-[9px] min-h-[21px] text-base leading-[21px] text-alert">
          {error}
        </p>
        <button type="submit" disabled={busy} className="btn-main tap disabled:opacity-60">
          {busy ? "Un instant…" : texts.action}
        </button>
      </form>
    </BottomSheet>
  );
}
