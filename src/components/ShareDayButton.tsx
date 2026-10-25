"use client";

import { useState } from "react";
import { Check, Send } from "lucide-react";
import { shareOrCopy } from "@/lib/share";

// « Envoyer à mes potes » : les pronos d'une journée (et les points gagnés
// quand elle est finie), par le menu de partage du téléphone.
export default function ShareDayButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const result = await shareOrCopy({ title: "Mes pronos · La Nuit Hockey", text, url: window.location.origin });
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-800/60 bg-sky-950/40 py-3 text-sm font-semibold text-sky-200 transition-transform active:scale-[0.98]"
    >
      {copied ? <Check size={16} aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
      {copied ? "Message copié !" : "Envoyer mes pronos à mes potes"}
    </button>
  );
}
