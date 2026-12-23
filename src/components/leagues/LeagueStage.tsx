import type { ReactNode } from "react";
import PodiumStage, { STEPS } from "@/components/ranking/PodiumStage";
import Puck from "@/components/relief/Puck";

// Un podium avec mon palet en haut et deux places à prendre : pas encore de
// ligue, une ligue toute neuve, ou pas encore d'ami. `place(x, pied)` dessine
// une place vide.
export type Me = { name: string; avatarUrl: string | null; favorite: string | null };

export default function LeagueStage({ me, children }: { me: Me; children: ReactNode }) {
  return (
    <PodiumStage height={216} top={64} rise={56}>
      <Puck
        name={me.name}
        avatarUrl={me.avatarUrl}
        favorite={me.favorite}
        size={74}
        eager
        className="drop !absolute"
        style={{ left: STEPS[0].x - 37, top: 9, animationDuration: "460ms" }}
      />
      {children}
    </PodiumStage>
  );
}

// Style d'une place vide, à poser sur un bouton : 70 px au doigt, 56 à l'œil.
export function freeSpot(step: 1 | 2) {
  const { x, foot } = STEPS[step];
  return {
    className: "absolute grid h-[70px] w-[70px] place-items-center",
    style: { left: x - 35, top: foot - 59 },
  };
}

export const SPOT =
  "grid h-14 w-14 place-items-center rounded-full bg-white/7 text-ink shadow-[inset_0_0_0_2px_rgba(255,255,255,0.32)]";
