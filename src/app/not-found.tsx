import type { Metadata } from "next";
import Link from "next/link";
import DeadEnd from "@/components/DeadEnd";

export const metadata: Metadata = { title: "Page introuvable · La Nuit Hockey" };

// Adresse inconnue, ou notFound() : joueur supprimé, ligue quittée, lien de
// partage abîmé…
export default function NotFound() {
  return (
    <DeadEnd title="Page introuvable" text="Le lien est peut-être trop vieux, ou mal copié.">
      <Link href="/" className="btn-main tap">
        Aller à l’accueil
      </Link>
    </DeadEnd>
  );
}
