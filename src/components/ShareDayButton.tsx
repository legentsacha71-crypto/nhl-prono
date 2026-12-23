"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { createShareLink } from "@/app/partage/actions";
import { fetchShareImage, shareImageLink } from "@/lib/share";

// « Envoyer mes pronos à mes potes » : les pronos d'une journée en image
// (avec les points gagnés quand elle est finie), par le menu de partage du
// téléphone. L'image est préparée dès que le bouton apparaît à l'écran :
// Safari n'accepte de partager un fichier que juste après le toucher.
export default function ShareDayButton({
  label,
  text,
  league,
  games,
}: {
  label: string;
  text: string;
  league: "nhl" | "magnus";
  games: { id: number; home: string; away: string }[];
}) {
  const [copied, setCopied] = useState(false);
  const [prepared, setPrepared] = useState<{ url: string; file: File | null } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const key = games.map((g) => g.id).join(",");

  useEffect(() => {
    const button = ref.current;
    if (!button) return;
    let cancelled = false;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      createShareLink({ kind: "day", league, games })
        .then(async (link) => {
          if (!link.url) return;
          const file = await fetchShareImage(link.url);
          if (!cancelled) setPrepared({ url: link.url, file });
        })
        .catch(() => {});
    });
    observer.observe(button);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
    // `key` résume la liste des matchs : la préparer à nouveau quand elle change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, league]);

  async function share() {
    const url = prepared?.url ?? window.location.origin;
    const result = await shareImageLink({ title: "Mes pronos · La Nuit Hockey", text, url, file: prepared?.file ?? null });
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button
      ref={ref}
      type="button"
      onClick={share}
      className="btn-soft tap w-full"
    >
      <span className="flex items-center gap-2">
        {copied ? (
          <Check size={18} strokeWidth={2.6} aria-hidden="true" />
        ) : (
          <Share2 size={18} strokeWidth={2.3} aria-hidden="true" />
        )}
        {copied ? "Message copié" : label}
      </span>
    </button>
  );
}
