"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/BottomSheet";
import { deleteLeague, renameLeague } from "@/app/leagues/actions";
import { LEAGUE_NAME_MAX } from "@/lib/leagueName";
import { hapticSuccess } from "@/lib/native";
import { setPendingHref } from "@/lib/navigationPending";

const OFFLINE = { error: "Pas de réseau, réessaie." };

// Tout en bas d'une ligue, pour son créateur : la renommer ou la supprimer,
// en deux temps pour éviter un appui malheureux.
export default function LeagueSettings({ id, name, others }: { id: string; name: string; others: number }) {
  const [step, setStep] = useState<"closed" | "edit" | "delete">("closed");
  return (
    <>
      <button type="button" onClick={() => setStep("edit")} className="mx-2 mt-2.5 block h-11 px-2 text-[15px] text-mute">
        Renommer ou supprimer la ligue
      </button>
      {/* Une seule feuille dont le contenu change : deux feuilles qui se
          succèdent se marcheraient dessus dans l'historique. */}
      {step !== "closed" && (
        <BottomSheet title={step === "edit" ? "Ta ligue" : "Supprimer la ligue\u00a0?"} onClose={() => setStep("closed")}>
          {step === "edit" ? (
            <>
              <Rename id={id} name={name} onDone={() => setStep("closed")} />
              <button
                type="button"
                onClick={() => setStep("delete")}
                className="mt-3 h-11 w-full text-base font-semibold text-alert"
              >
                Supprimer la ligue
              </button>
            </>
          ) : (
            <Delete id={id} name={name} others={others} onCancel={() => setStep("closed")} />
          )}
        </BottomSheet>
      )}
    </>
  );
}

function Rename({ id, name, onDone }: { id: string; name: string; onDone: () => void }) {
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(e: FormEvent) {
    e.preventDefault();
    const next = draft.trim();
    if (!next) return setError("Donne-lui un nom.");
    if (next === name) return onDone();
    setError(null);
    startTransition(async () => {
      const result = await renameLeague(id, next).catch(() => OFFLINE);
      if (result.error) return setError(result.error);
      void hapticSuccess();
      onDone();
    });
  }

  return (
    <form onSubmit={save} noValidate>
      <label className="block pt-1 text-base leading-5 text-soft">
        Nom de la ligue
        <input
          type="text"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          maxLength={LEAGUE_NAME_MAX}
          autoComplete="off"
          enterKeyHint="done"
          className="field mt-2 !h-14 !text-[19px] font-semibold"
        />
      </label>
      <p role="alert" className="mx-0.5 mb-[13px] mt-[9px] min-h-[21px] text-base leading-[21px] text-alert">
        {error}
      </p>
      <button type="submit" disabled={pending} className="btn-main tap disabled:opacity-60">
        {pending ? "Un instant…" : "Enregistrer"}
      </button>
    </form>
  );
}

function Delete({
  id,
  name,
  others,
  onCancel,
}: {
  id: string;
  name: string;
  others: number;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [pending, startTransition] = useTransition();
  const busy = pending || leaving;

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteLeague(id).catch(() => OFFLINE);
      if (result.error) return setError(result.error);
      setLeaving(true);
      setPendingHref("/leagues");
      router.replace("/leagues");
    });
  }

  return (
    <>
      <p className="mb-5 mt-1 text-[17px] leading-[23px] text-soft">
        <span className="font-semibold text-ink">«&nbsp;{name}&nbsp;»</span> disparaîtra pour de bon, avec son classement et son
        chat{others > 1 ? `, pour toi et les ${others} autres joueurs, qui seront prévenus` : others === 1 ? ", pour toi et l’autre joueur, qui sera prévenu" : ""}. Les points de chacun ne changent pas.
      </p>
      {error && (
        <p role="alert" className="mb-3 text-base text-alert">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={onCancel} className="btn-soft tap">
          Garder
        </button>
        <button type="button" onClick={remove} disabled={busy} className="btn-soft tap !text-alert disabled:opacity-60">
          {busy ? "Un instant…" : "Supprimer"}
        </button>
      </div>
    </>
  );
}
