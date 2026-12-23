/* eslint-disable @next/next/no-img-element -- voir Crest.tsx */
import type { CSSProperties, ReactNode } from "react";
import type { ProfileRingTier } from "@/lib/profileRings";

// L'anneau gagné par un joueur, autour de son palet (`children`, posé au
// milieu ; il fait 78 % de l'anneau).
export default function Ring({
  tier,
  size,
  className = "",
  style,
  children,
}: {
  tier: ProfileRingTier;
  size: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      {children}
      <img
        src={tier.image}
        alt={`Anneau ${tier.label}`}
        width={260}
        height={260}
        draggable={false}
        className="absolute inset-0 h-full w-full select-none"
      />
    </span>
  );
}
