"use client";

import { useState } from "react";
import SubmitButton from "./SubmitButton";

type DeleteAccountFormProps = {
  deleteAccount: () => Promise<void>;
  // Dans le menu, la section est déjà ouverte par l'entrée "Supprimer mon
  // compte" : on saute le lien intermédiaire, et "Annuler" referme la section
  // au lieu de revenir à ce lien.
  startExpanded?: boolean;
  onCancel?: () => void;
};

const CONFIRM_WORD = "SUPPRIMER";

// Suppression de compte : action irréversible, donc protégée par une étape
// de confirmation explicite (saisir un mot précis) plutôt qu'un simple
// clic, pour éviter les suppressions accidentelles.
export default function DeleteAccountForm({ deleteAccount, startExpanded = false, onCancel }: DeleteAccountFormProps) {
  const [expanded, setExpanded] = useState(startExpanded);
  const [confirmText, setConfirmText] = useState("");

  if (!expanded) {
    return (
      <button type="button" onClick={() => setExpanded(true)} className="h-11 text-base font-semibold text-mute">
        Supprimer mon compte
      </button>
    );
  }

  return (
    <form action={deleteAccount} className="space-y-3">
      <p className="text-base leading-[21px] text-soft">
        C’est définitif&nbsp;: ton profil, tes pronos, tes amis et tes messages seront supprimés. Écris{" "}
        <span className="font-title text-ink">{CONFIRM_WORD}</span> pour confirmer.
      </p>
      <input
        type="text"
        value={confirmText}
        onChange={(e) => setConfirmText(e.target.value)}
        placeholder={CONFIRM_WORD}
        aria-label={`Écris ${CONFIRM_WORD} pour confirmer`}
        autoComplete="off"
        className="field"
      />
      <SubmitButton
        disabled={confirmText !== CONFIRM_WORD}
        className="btn-soft tap w-full !bg-none !bg-[#8f1d1d] disabled:cursor-not-allowed disabled:opacity-50"
      >
        Supprimer définitivement
      </SubmitButton>
      <button
        type="button"
        onClick={() => {
          setConfirmText("");
          if (onCancel) onCancel();
          else setExpanded(false);
        }}
        className="h-11 w-full text-base font-semibold text-soft"
      >
        Annuler
      </button>
    </form>
  );
}
