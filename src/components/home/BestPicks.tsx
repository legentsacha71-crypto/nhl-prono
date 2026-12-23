import Link from "next/link";
import { Target, Zap } from "lucide-react";
import Crest from "@/components/relief/Crest";
import Puck from "@/components/relief/Puck";
import { Rim } from "@/components/relief/Arena";
import { matchDayKey } from "@/lib/gameDates";
import { matchLight } from "@/lib/light";
import { eveningTitle } from "@/lib/matchView";
import type { TopPick } from "@/lib/topPicks";

// Les meilleurs pronos de la dernière soirée, tous joueurs confondus : une
// bande de petites affiches qui défile.
export default function BestPicks({ nightStart, picks, now }: { nightStart: string; picks: TopPick[]; now: Date }) {
  return (
    <section className="mt-10">
      <h2 className="flex items-baseline justify-between gap-3 px-4">
        <span className="font-poster text-[21px] leading-[26px]">Les meilleurs pronos</span>
        <span className="text-[15px] text-mute">{eveningTitle(matchDayKey(nightStart), now)}</span>
      </h2>
      <ol
        className="no-bar mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-6"
        aria-label="Meilleurs pronos de la soirée"
      >
        {picks.map((pick) => {
          const lights = matchLight(pick.league, pick.homeAbbrev, pick.awayAbbrev);
          return (
            <li key={`${pick.userId}-${pick.homeAbbrev}-${pick.awayAbbrev}`} className="flex-none snap-start">
              <Link
                href={`/profil/${pick.userId}`}
                prefetch={false}
                aria-label={`${pick.username}, prono ${pick.predictedHome} à ${pick.predictedAway} sur ${pick.homeAbbrev} contre ${pick.awayAbbrev}, ${pick.homeScore} à ${pick.awayScore}\u00a0: ${pick.points} points${pick.isExactScore ? ", score exact" : ""}`}
                className="tap relative block h-[196px] w-[152px] rounded-[20px]"
                style={{ boxShadow: `0 2px 0 #020304, 0 14px 28px -14px ${lights[0][1]}` }}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 overflow-hidden rounded-[20px]"
                  style={{
                    background: `linear-gradient(180deg, transparent 30%, #0c0d11 68%), linear-gradient(112deg, ${lights[0][1]} 8%, ${lights[0][2]} 49%, ${lights[1][2]} 51%, ${lights[1][1]} 92%)`,
                  }}
                >
                  <span className="mist absolute inset-x-0 top-0 h-24 opacity-70" />
                  <Rim radius={20} strong />
                </span>
                <Crest abbrev={pick.homeAbbrev} side="home" size={74} className="absolute -left-1 top-1.5" />
                <Crest abbrev={pick.awayAbbrev} side="away" size={74} className="absolute -right-1 top-1.5" />
                <span className="score font-poster absolute inset-x-0 top-[80px] text-center text-[28px] leading-8">
                  {pick.homeScore}-{pick.awayScore}
                </span>
                <span className="absolute inset-x-3 bottom-3">
                  <span className="flex items-center gap-1.5">
                    <Puck name={pick.username} avatarUrl={pick.avatarUrl} favorite={pick.favorite} size={26} />
                    <span className="min-w-0 truncate text-[15px] font-semibold leading-[18px]">{pick.username}</span>
                  </span>
                  <span className="mt-1.5 flex items-end justify-between">
                    <span className="text-sm leading-[18px] text-soft">
                      {pick.isExactScore ? "exact" : `prono ${pick.predictedHome}-${pick.predictedAway}`}
                    </span>
                    <span
                      className={`font-title flex items-center gap-1 text-[17px] leading-5 ${pick.isExactScore ? "text-gold" : ""}`}
                    >
                      {pick.boosted && <Zap size={15} strokeWidth={2.4} aria-hidden="true" className="text-gold" />}
                      {pick.isExactScore && <Target size={16} strokeWidth={2.3} aria-hidden="true" />}+{pick.points}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
