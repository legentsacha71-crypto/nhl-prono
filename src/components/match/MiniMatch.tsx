import type { ReactNode } from "react";
import { Rim } from "@/components/relief/Arena";
import Crest from "@/components/relief/Crest";
import { matchLight, rowLight } from "@/lib/light";
import type { League } from "@/lib/matchDayTypes";
import type { Outcome } from "@/lib/odds";

// Un match en tout petit, là où une ligne entière prendrait trop de place
// (chat, notifications) : les deux logos, et au centre un prono ou un score.
export default function MiniMatch({
  league,
  home,
  away,
  outcome = null,
  children,
}: {
  league: League;
  home: string;
  away: string;
  // Qui est éclairé : le gagnant, les deux pour un nul ou un prono.
  outcome?: Outcome | null;
  children: ReactNode;
}) {
  const lights = matchLight(league, home, away);
  const homeOn = outcome !== "away";
  const awayOn = outcome !== "home";
  const dim = "brightness(0.4) saturate(0.6)";
  return (
    <span className="relative grid h-[68px] w-[252px] max-w-full grid-cols-[62px_minmax(0,1fr)_62px] items-center rounded-[18px] bg-[#101217] shadow-[0_2px_0_#020304]">
      <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-[18px]">
        {homeOn && <span className="absolute inset-y-0 left-0 right-[38%]" style={{ background: rowLight(lights[0], "home") }} />}
        {awayOn && <span className="absolute inset-y-0 left-[38%] right-0" style={{ background: rowLight(lights[1], "away") }} />}
        <Rim radius={18} />
      </span>
      <Crest abbrev={home} side="home" size={58} lazy className="relative" style={{ filter: homeOn ? undefined : dim }} />
      <span className="relative flex flex-col items-center gap-[3px]">{children}</span>
      <Crest abbrev={away} side="away" size={58} lazy className="relative ml-1" style={{ filter: awayOn ? undefined : dim }} />
    </span>
  );
}
