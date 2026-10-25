"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, MessageCircle, Send, Share2 } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import { sharePrediction } from "@/app/leagues/[id]/chat/actions";
import { hapticSuccess, hapticTap } from "@/lib/native";
import { shareOrCopy } from "@/lib/share";

// « Partager » sur la carte d'un match pronostiqué : envoie le prono dans le
// chat d'une de ses ligues (il y apparaît comme une petite carte de match),
// ou dans une autre appli (WhatsApp, SMS…). La fenêtre est rendue dans
// <body> (portail) : les onglets coulissants de la page Matchs, déplacés par
// transform, piégeraient sinon un élément `fixed`.

export type ShareLeague = { id: string; name: string };

const KICKOFF = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

export default function SharePronoButton({
  gameId,
  homeAbbrev,
  awayAbbrev,
  startTime,
  homeScore,
  awayScore,
  leagues,
}: {
  gameId: number;
  homeAbbrev: string;
  awayAbbrev: string;
  startTime: string;
  homeScore: number;
  awayScore: number;
  leagues: ShareLeague[];
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<Set<string>>(() => new Set());
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [, startTransition] = useTransition();
  const titleId = `share-prono-${gameId}`;
  const when = KICKOFF.format(new Date(startTime));

  function sendTo(leagueId: string) {
    setSending(leagueId);
    setError(null);
    void hapticTap();
    startTransition(async () => {
      const result = await sharePrediction(leagueId, { gameId, homeAbbrev, awayAbbrev }).catch(() => ({
        error: "Envoi impossible, réessaie.",
      }));
      setSending(null);
      if (result.error) {
        setError(result.error);
        return;
      }
      void hapticSuccess();
      setSent((s) => new Set(s).add(leagueId));
    });
  }

  async function shareElsewhere() {
    const text = `🏒 Mon prono pour ${homeAbbrev} – ${awayAbbrev} (${when}) : ${homeScore}-${awayScore}\n\nEt toi, tu dis quoi ? Viens pronostiquer sur La Nuit Hockey 👇`;
    if ((await shareOrCopy({ title: "Mon prono · La Nuit Hockey", text, url: window.location.origin })) === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void hapticTap();
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-700 px-3 py-1.5 text-xs font-semibold text-neutral-200 transition-transform active:scale-[0.97]"
      >
        <Share2 size={14} aria-hidden="true" />
        Partager mon prono
      </button>

      {open &&
        createPortal(
          <BottomSheet labelledBy={titleId} onClose={() => setOpen(false)}>
            <h2 id={titleId} className="text-center text-lg font-bold text-neutral-50">
              Partager mon prono
            </h2>
            <div className="mt-3 rounded-xl bg-neutral-800/70 px-4 py-3 text-center">
              <p className="font-display text-3xl tracking-wide text-neutral-50">
                {homeAbbrev} <span className="text-sky-400">{homeScore} - {awayScore}</span> {awayAbbrev}
              </p>
              <p className="mt-0.5 text-xs text-neutral-400 first-letter:uppercase">{when}</p>
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-neutral-500">Dans le chat de ma ligue</p>
            {leagues.length === 0 ? (
              <p className="mt-2 text-sm text-neutral-400">
                Tu n&apos;as pas encore de ligue.{" "}
                <Link href="/leagues" className="font-semibold text-sky-400">
                  Créer une ligue
                </Link>
              </p>
            ) : (
              <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto">
                {leagues.map((league) => {
                  const done = sent.has(league.id);
                  return (
                    <li key={league.id} className="flex items-center gap-3 rounded-xl bg-neutral-800/60 px-3.5 py-2.5">
                      <MessageCircle size={18} className="shrink-0 text-sky-400" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-100">{league.name}</span>
                      <button
                        type="button"
                        disabled={done || sending !== null}
                        onClick={() => sendTo(league.id)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-transform active:scale-[0.97] ${
                          done ? "bg-emerald-500/15 text-emerald-300" : "bg-sky-500 text-neutral-950 disabled:opacity-60"
                        }`}
                      >
                        {done ? (
                          <>
                            <Check size={14} aria-hidden="true" /> Envoyé
                          </>
                        ) : sending === league.id ? (
                          "Envoi…"
                        ) : (
                          <>
                            <Send size={13} aria-hidden="true" /> Envoyer
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {error && <p className="mt-2 text-center text-xs text-red-400">{error}</p>}

            <button
              type="button"
              onClick={shareElsewhere}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-700 py-3 text-sm font-semibold text-neutral-100 transition-transform active:scale-[0.98]"
            >
              {copied ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />}
              {copied ? "Message copié !" : "Dans une autre appli (WhatsApp, SMS…)"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-2 w-full rounded-xl py-3 text-sm font-semibold text-neutral-400"
            >
              Fermer
            </button>
          </BottomSheet>,
          document.body,
        )}
    </>
  );
}
