"use client";

import DeadEnd from "@/components/DeadEnd";

// Filet de sécurité de toutes les pages (Matchs a le sien, plus précis) : la
// barre du bas reste utilisable, et « Réessayer » relance la page sans
// recharger toute l'appli.
export default function PageError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <DeadEnd title="Ça n’a pas marché" text="Cette page n’a pas pu s’afficher. Tes pronos, eux, sont bien gardés.">
      <button type="button" onClick={() => unstable_retry()} className="btn-main tap">
        Réessayer
      </button>
    </DeadEnd>
  );
}
