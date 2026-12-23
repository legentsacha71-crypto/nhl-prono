"use client";

import { useState, type ReactNode } from "react";
import { shareOrCopy } from "@/lib/share";

// Inviter des potes dans une ligue : menu de partage du téléphone (WhatsApp,
// SMS…), ou à défaut copie du message. Le lien /rejoindre/<code> fait
// rejoindre la ligue en un geste.
export default function InviteButton({
  name,
  code,
  className,
  label,
  children,
}: {
  name: string;
  code: string;
  className: string;
  // Pour un bouton sans texte.
  label?: string;
  children: ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  async function invite() {
    const url = `${window.location.origin}/rejoindre/${code}`;
    const text = `Rejoins ma ligue « ${name} » sur La Nuit Hockey 🏒\nCode : ${code}`;
    if ((await shareOrCopy({ title: "La Nuit Hockey", text, url })) === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 1700);
    }
  }

  return (
    <button type="button" onClick={invite} aria-label={label} className={className}>
      {copied && !label ? "Lien copié" : children}
      {copied && (
        <span role="status" className="sr-only">
          Lien copié
        </span>
      )}
    </button>
  );
}
