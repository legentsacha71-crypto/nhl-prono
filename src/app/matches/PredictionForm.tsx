"use client";

import { useEffect, useRef, useState } from "react";
import { unstable_isUnrecognizedActionError } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { submitPrediction } from "./actions";
import { hapticTap } from "@/lib/native";
import { MAX_PREDICTED_SCORE } from "@/lib/predictionRules";

type Props = {
  gameId: number;
  startTimeUTC: string;
  awayAbbrev: string;
  homeAbbrev: string;
  initialAwayScore?: number;
  initialHomeScore?: number;
};

type SaveStatus = "idle" | "saving" | "saved" | "error";

const SAVE_DELAY_MS = 700;

// Pavé numérique pur sur mobile (iOS affiche sinon un clavier avec lettres
// et ponctuation pour type="number") : champ texte + inputMode "numeric" +
// pattern chiffres, et on ne garde que les chiffres saisis (2 maximum).
const SCORE_INPUT_PROPS = {
  type: "text",
  inputMode: "numeric",
  pattern: "[0-9]*",
  maxLength: 2,
  autoComplete: "off",
  enterKeyHint: "done",
} as const;

function digitsOnly(value: string) {
  return value.replace(/\D/g, "").slice(0, 2);
}
const RETRY_DELAY_MS = 1500;

// − / + : un but de moins ou de plus sans ouvrir le clavier. Depuis une
// case vide, « + » met 1 et « − » met 0.
function stepScore(current: string, delta: number): string {
  if (current === "") return delta > 0 ? "1" : "0";
  return String(Math.min(MAX_PREDICTED_SCORE, Math.max(0, Number(current) + delta)));
}

const STEP_BUTTON =
  "flex h-9 w-9 items-center justify-center rounded-full bg-neutral-800 text-neutral-300 transition-transform active:scale-90 disabled:opacity-30";

function ScoreStepper({
  id,
  team,
  value,
  locked,
  onChange,
}: {
  id: string;
  team: string;
  value: string;
  locked: boolean;
  onChange: (value: string) => void;
}) {
  function step(delta: number) {
    void hapticTap();
    onChange(stepScore(value, delta));
  }
  return (
    <div className="flex flex-col items-center gap-1">
      <label htmlFor={id} className="text-xs text-neutral-500">
        {team}
      </label>
      <div className="flex items-center gap-1">
        {!locked && (
          <button
            type="button"
            aria-label={`Un but de moins pour ${team}`}
            disabled={value === "0"}
            onClick={() => step(-1)}
            className={STEP_BUTTON}
          >
            <Minus size={16} aria-hidden="true" />
          </button>
        )}
        <input
          id={id}
          {...SCORE_INPUT_PROPS}
          disabled={locked}
          value={value}
          placeholder="–"
          onChange={(e) => onChange(digitsOnly(e.target.value))}
          className="h-12 w-12 rounded-lg border border-neutral-700 bg-neutral-800 text-center font-display text-2xl leading-none text-neutral-50 placeholder:text-neutral-600 transition-colors focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500/50 disabled:opacity-50"
        />
        {!locked && (
          <button
            type="button"
            aria-label={`Un but de plus pour ${team}`}
            disabled={value !== "" && Number(value) >= MAX_PREDICTED_SCORE}
            onClick={() => step(1)}
            className={STEP_BUTTON}
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

// Plus de bouton "Valider" : chaque score tapé est sauvegardé automatiquement
// après une courte pause (debounce), directement via la Server Action —
// rendu plus moderne et sans friction pour l'utilisateur. Le verrouillage
// une fois le match commencé reste appliqué côté serveur dans
// submitPrediction ; on le reflète aussi ici pour désactiver les champs sans
// attendre un refresh de page.
export default function PredictionForm({
  gameId,
  startTimeUTC,
  awayAbbrev,
  homeAbbrev,
  initialAwayScore,
  initialHomeScore,
}: Props) {
  const [awayScore, setAwayScore] = useState(
    initialAwayScore != null ? String(initialAwayScore) : "",
  );
  const [homeScore, setHomeScore] = useState(
    initialHomeScore != null ? String(initialHomeScore) : "",
  );
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [locked, setLocked] = useState(
    () => Date.now() >= new Date(startTimeUTC).getTime(),
  );
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Numéro de la dernière sauvegarde lancée : un second essai ne doit pas
  // réécrire un score plus ancien par-dessus un score tapé entre-temps.
  const saveSeq = useRef(0);

  useEffect(() => {
    if (locked) return;
    // setTimeout overflow au-delà d'environ 24,8 jours (limite d'un entier
    // 32 bits signé) : un délai plus long se déclenche immédiatement au lieu
    // d'attendre. Les matchs pouvant être annoncés des mois à l'avance, on
    // vérifie plutôt à intervalle régulier plutôt qu'avec un délai unique.
    const interval = setInterval(() => {
      if (Date.now() >= new Date(startTimeUTC).getTime()) {
        setLocked(true);
      }
    }, 30_000);
    return () => clearInterval(interval);
  }, [startTimeUTC, locked]);

  useEffect(() => {
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
  }, []);

  function scheduleSave(nextAway: string, nextHome: string) {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);

    const awayNum = Number(nextAway);
    const homeNum = Number(nextHome);
    const isValid =
      nextAway !== "" &&
      nextHome !== "" &&
      Number.isInteger(awayNum) &&
      Number.isInteger(homeNum) &&
      awayNum >= 0 &&
      homeNum >= 0;

    if (!isValid) {
      setStatus("idle");
      return;
    }
    if (awayNum > MAX_PREDICTED_SCORE || homeNum > MAX_PREDICTED_SCORE) {
      setStatus("error");
      return;
    }

    saveTimeout.current = setTimeout(async () => {
      const seq = ++saveSeq.current;
      setStatus("saving");
      const formData = new FormData();
      formData.set("gameId", String(gameId));
      formData.set("startTimeUTC", startTimeUTC);
      formData.set("awayScore", nextAway);
      formData.set("homeScore", nextHome);
      try {
        await submitPrediction(formData);
        if (seq === saveSeq.current) {
          setStatus("saved");
          void hapticTap();
        }
        return;
      } catch (err) {
        // Appli restée ouverte pendant une mise en ligne : le serveur ne
        // connaît plus cette version de l'action et refusera chaque score.
        // Recharger la page récupère la nouvelle version.
        if (unstable_isUnrecognizedActionError(err)) {
          window.location.reload();
          return;
        }
      }
      // Coupure réseau passagère (fréquente sur mobile) : un second essai
      // avant d'afficher "Erreur", sauf si un score plus récent a été tapé.
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      if (seq !== saveSeq.current) return;
      try {
        await submitPrediction(formData);
        if (seq === saveSeq.current) {
          setStatus("saved");
          void hapticTap();
        }
      } catch {
        if (seq !== saveSeq.current) return;
        setStatus("error");
        if (Date.now() >= new Date(startTimeUTC).getTime()) {
          setLocked(true);
        }
      }
    }, SAVE_DELAY_MS);
  }

  const statusContent = locked ? (
    <span className="text-neutral-600">🔒 Verrouillé</span>
  ) : status === "saving" ? (
    <span className="text-neutral-500">Enregistrement…</span>
  ) : status === "saved" ? (
    <span className="text-emerald-400">✓ Enregistré</span>
  ) : status === "error" ? (
    <span className="text-red-400">Erreur</span>
  ) : (
    <span className="text-neutral-700">&nbsp;</span>
  );

  function change(side: "home" | "away", value: string) {
    if (side === "home") {
      setHomeScore(value);
      scheduleSave(awayScore, value);
    } else {
      setAwayScore(value);
      scheduleSave(value, homeScore);
    }
  }

  return (
    <div className="mt-3">
      <div className="flex items-end justify-center gap-2">
        <ScoreStepper
          id={`home-${gameId}`}
          team={homeAbbrev}
          value={homeScore}
          locked={locked}
          onChange={(value) => change("home", value)}
        />
        <span className="pb-3 text-sm text-neutral-600">-</span>
        <ScoreStepper
          id={`away-${gameId}`}
          team={awayAbbrev}
          value={awayScore}
          locked={locked}
          onChange={(value) => change("away", value)}
        />
      </div>
      <p className="mt-1.5 h-4 text-center text-[11px]" aria-live="polite">
        {statusContent}
      </p>
    </div>
  );
}
