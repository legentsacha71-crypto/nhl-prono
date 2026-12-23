"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { cameFromInside } from "@/lib/navigationPending";

// Flèche de retour, à gauche du titre : revient là d'où l'on vient (même
// soir, même hauteur dans la page), ou à `href` si la page a été ouverte
// directement (notification, lien partagé).
export default function BackLink({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      aria-label={label}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || !cameFromInside()) return;
        e.preventDefault();
        const here = window.location.pathname;
        router.back();
        // Rien derrière : on y va directement.
        setTimeout(() => {
          if (window.location.pathname === here) router.push(href);
        }, 600);
      }}
      className="grid h-11 w-11 flex-none place-items-center"
    >
      <ChevronLeft size={26} strokeWidth={2.4} aria-hidden="true" />
    </Link>
  );
}
