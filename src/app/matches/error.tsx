"use client";

import DeadEnd from "@/components/DeadEnd";

// Filet de sécurité pour tout ce qui échapperait encore au .catch() posé sur
// chaque source de données dans page.tsx (ex. une requête Supabase qui
// plante) : sans error.tsx, une erreur ici rendait tout l'onglet Matchs
// inaccessible (écran cassé, sans même la barre du bas pour changer
// d'onglet). unstable_retry() relance le rendu de la page sans recharger
// toute l'appli.
export default function MatchesError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <DeadEnd
      title="Les matchs n’arrivent pas"
      text="Un site de scores est sûrement en panne. Tes pronos, eux, sont bien gardés."
    >
      <button type="button" onClick={() => unstable_retry()} className="btn-main tap">
        Réessayer
      </button>
    </DeadEnd>
  );
}
