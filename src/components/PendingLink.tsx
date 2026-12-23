"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { setPendingHref } from "@/lib/navigationPending";

// Lien vers une autre page de l'appli : l'onglet du bas s'allume et le
// squelette de la page s'affiche dès l'appui, sans attendre le serveur (voir
// NavigationOverlay).
export default function PendingLink({ href, onClick, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const pathname = usePathname();
  return (
    <Link
      {...props}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
        const path = href.split(/[?#]/)[0];
        if (path !== pathname) setPendingHref(path);
      }}
    />
  );
}
