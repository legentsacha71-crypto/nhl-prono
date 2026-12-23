"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import GhostOf from "@/components/Ghosts";
import {
  getPendingHref,
  notePage,
  setPendingHref,
  subscribePendingHref,
} from "@/lib/navigationPending";

// Filet de sécurité : une navigation qui n'aboutit jamais (réseau coupé...)
// ne doit pas laisser le squelette affiché indéfiniment.
const MAX_PENDING_MS = 12_000;

// Squelette affiché dès l'appui sur un onglet ou un lien, par-dessus
// l'ancienne page, le temps que le serveur prépare la nouvelle. On ne s'appuie
// pas sur loading.tsx : en production, Next.js affichait parfois un écran vide
// ou rien du tout juste après l'ouverture de l'appli. Les barres du haut et du
// bas (z-50) restent visibles et utilisables.
export default function NavigationOverlay() {
  const pending = useSyncExternalStore(
    subscribePendingHref,
    getPendingHref,
    () => null,
  );
  const pathname = usePathname();

  useEffect(() => {
    setPendingHref(null);
    notePage();
  }, [pathname]);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setPendingHref(null), MAX_PENDING_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  if (!pending) return null;

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-background pt-[var(--bar-top)]">
      <div className="mx-auto w-full max-w-md">
        <GhostOf path={pending} />
      </div>
    </div>
  );
}
