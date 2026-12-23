"use client";

import { useState } from "react";
import { hapticTap } from "@/lib/native";

// Le code d'une ligue, pour ceux qui préfèrent le dicter.
export default function CodeBox({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    void hapticTap();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1700);
    } catch {
      // Copie refusée par le téléphone : le code reste lisible à l'écran.
    }
  }

  return (
    <div className="well mx-3 flex items-center gap-3 rounded-[18px] py-2.5 pl-[18px] pr-2.5">
      <p className="flex-1 text-[15px] leading-[19px] text-mute">
        Code de la ligue
        <span className="font-poster block select-text text-[25px] leading-[31px] !tracking-[0.05em] text-ink">{code}</span>
      </p>
      <button type="button" onClick={copy} aria-label="Copier le code" className="btn-soft tap min-w-[112px]">
        <span role="status">{copied ? "Copié" : "Copier"}</span>
      </button>
    </div>
  );
}
