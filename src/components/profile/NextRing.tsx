/* eslint-disable @next/next/no-img-element -- voir Crest.tsx */
import type { CSSProperties } from "react";
import { formatPoints } from "@/lib/formatPoints";
import { getNextRingTier, getRingForPoints, PROFILE_RING_TIERS } from "@/lib/profileRings";

const SIZE = 104;

function RingImage({ src, className = "", style }: { src: string; className?: string; style?: CSSProperties }) {
  return (
    <img
      src={src}
      alt=""
      width={260}
      height={260}
      draggable={false}
      className={`block select-none ${className}`}
      style={style}
    />
  );
}

// L'anneau suivant se remplit avec mes points ; ceux déjà gagnés à côté.
export default function NextRing({ points }: { points: number }) {
  const current = getRingForPoints(points);
  const next = getNextRingTier(points);
  const won = PROFILE_RING_TIERS.filter((tier) => tier.threshold <= points);
  const goal = next ?? current;
  const percent = next
    ? Math.floor(((points - current.threshold) / (next.threshold - current.threshold)) * 100)
    : 100;

  return (
    <div className="mx-4 flex items-center gap-4">
      <span
        role="img"
        aria-label={`Anneau ${goal.label} rempli à ${percent} %`}
        className="relative flex-none"
        style={{ width: SIZE, height: SIZE }}
      >
        <RingImage
          src={goal.image}
          className="absolute inset-0 h-full w-full opacity-20"
          style={{ filter: "grayscale(0.7)" }}
        />
        <span
          className="ring-fill absolute inset-0"
          style={{ "--fill": `${(percent * 3.6).toFixed(1)}deg` } as CSSProperties}
        >
          <RingImage src={goal.image} className="h-full w-full" />
        </span>
        <span
          className={`font-poster absolute inset-0 grid place-items-center whitespace-nowrap leading-none ${
            next ? "text-[21px]" : "text-[17px]"
          }`}
        >
          {percent} %
        </span>
      </span>
      <div className="min-w-0 text-base leading-[21px] text-soft">
        <p className="font-title text-xl leading-[26px] text-ink">{goal.label}</p>
        <p>
          {next
            ? `Encore ${formatPoints(next.threshold - points)} pts`
            : "Tu as gagné tous les anneaux de la saison."}
        </p>
        <p className="mt-[11px] text-[15px] leading-[18px] text-mute">
          Déjà gagnés<span className="sr-only">&nbsp;: {won.map((tier) => tier.label).join(", ")}</span>
        </p>
        <span aria-hidden="true" className="-ml-[3px] mt-1 flex">
          {won.map((tier, i) => (
            <RingImage key={tier.key} src={tier.image} className={`h-9 w-9 ${i > 0 ? "-ml-2" : ""}`} />
          ))}
        </span>
      </div>
    </div>
  );
}
