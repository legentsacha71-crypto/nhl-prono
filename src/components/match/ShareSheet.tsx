"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import MatchRow, { RowPick } from "./MatchRow";
import { sharePrediction } from "@/app/leagues/[id]/chat/actions";
import { createShareLink } from "@/app/partage/actions";
import { hapticSuccess, hapticTap } from "@/lib/native";
import { fetchShareImage, shareImageLink } from "@/lib/share";
import type { MatchItem, MatchView } from "@/lib/matchView";
import type { ShareLeague } from "@/lib/player";

// Partager un prono : dans le chat d'une de ses ligues (il y apparaît comme
// une petite carte de match), ou en image dans une autre appli.
export default function ShareSheet({
  item,
  view,
  leagues,
  onClose,
}: {
  item: MatchItem;
  view: MatchView;
  leagues: ShareLeague[];
  onClose: () => void;
}) {
  const { game, league } = item;
  const [sent, setSent] = useState<ReadonlySet<string>>(() => new Set());
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Lien et image préparés à l'ouverture : Safari n'accepte de partager un
  // fichier que juste après le geste du joueur.
  const [prepared, setPrepared] = useState<{ url: string; file: File | null } | null>(null);
  const [, startTransition] = useTransition();
  const home = game.homeTeam.abbrev;
  const away = game.awayTeam.abbrev;

  useEffect(() => {
    let cancelled = false;
    createShareLink({ kind: "prono", league, games: [{ id: game.id, home, away }] })
      .then(async (link) => {
        if (!link.url) throw new Error(link.error);
        const file = await fetchShareImage(link.url);
        if (!cancelled) setPrepared({ url: link.url, file });
      })
      .catch(() => {
        if (!cancelled) setError("L’image n’est pas disponible pour l’instant.");
      });
    return () => {
      cancelled = true;
    };
  }, [league, game.id, home, away]);

  function sendTo(leagueId: string) {
    setSending(leagueId);
    setError(null);
    void hapticTap();
    startTransition(async () => {
      const result = await sharePrediction(leagueId, { gameId: game.id, homeAbbrev: home, awayAbbrev: away }).catch(
        () => ({ error: "Envoi impossible, réessaie." }),
      );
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
    if (!prepared || !view.pick) return;
    const text = `🏒 Mon prono pour ${home} – ${away} : ${view.pick[0]}-${view.pick[1]}. Et toi, tu dis quoi ?`;
    const result = await shareImageLink({ title: "Mon prono · La Nuit Hockey", text, ...prepared });
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (!view.pick) return null;
  return (
    <BottomSheet title="Partager mon prono" onClose={onClose}>
      <div className="pt-3">
        <MatchRow
          league={league}
          home={{ abbrev: home, name: view.homeName }}
          away={{ abbrev: away, name: view.awayName }}
          outcome={view.pick[0] > view.pick[1] ? "home" : view.pick[0] < view.pick[1] ? "away" : "draw"}
          label={`${view.homeName} ${view.pick[0]}, ${view.awayName} ${view.pick[1]}`}
        >
          <RowPick pick={view.pick} points={null} bonus={null} />
        </MatchRow>
      </div>

      <h3 className="mt-6 text-[15px] leading-[18px] text-mute">Dans le chat de ma ligue</h3>
      {leagues.length === 0 ? (
        <p className="mt-2 text-[17px] leading-[23px] text-soft">
          Tu n’as pas encore de ligue.{" "}
          <Link href="/leagues" className="font-semibold text-ink underline underline-offset-4">
            Créer une ligue
          </Link>
        </p>
      ) : (
        <ul className="mt-1">
          {leagues.map((l) => {
            const done = sent.has(l.id);
            return (
              <li key={l.id} className="flex min-h-[60px] items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-lg font-semibold">{l.name}</span>
                {done ? (
                  <span className="flex h-11 items-center gap-1.5 px-2 font-semibold">
                    <Check size={19} strokeWidth={2.6} aria-hidden="true" /> Envoyé
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={sending !== null}
                    onClick={() => sendTo(l.id)}
                    className="btn-soft tap min-h-11 flex-none disabled:opacity-60"
                  >
                    {sending === l.id ? "Envoi…" : "Envoyer"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 text-base text-alert">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={shareElsewhere}
        disabled={!prepared}
        className="btn-main tap mt-5 disabled:opacity-60"
      >
        {copied ? "Lien copié" : prepared || error ? "Envoyer en image" : "Préparation de l’image…"}
      </button>
      <p className="mt-3 text-center text-[15px] text-mute">WhatsApp, Insta, SMS…</p>
    </BottomSheet>
  );
}
