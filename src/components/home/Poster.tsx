import { Target, Zap } from "lucide-react";
import Crest from "@/components/relief/Crest";
import { GoalDigits } from "@/components/relief/Digits";
import PickTiles from "@/components/relief/Tiles";
import { Ice, Rim, Split, TopShade } from "@/components/relief/Arena";
import { matchLight } from "@/lib/light";
import { shortStatus, verdictOf, whenLabel } from "@/lib/matchView";
import type { MatchRowData } from "@/components/match/useMatchViews";

// L'affiche d'un match, sur l'accueil : les deux équipes face à face avant le
// match, le score en relief ensuite. Dessinée pour 272 × 392 px.

const SHADOW = "drop-shadow(0 14px 14px rgba(0,0,0,0.42))";
const OFF = "brightness(0.4) saturate(0.6)";

export default function Poster({ row, today }: { row: MatchRowData; today: string }) {
  const { item, view } = row;
  const { league, game } = item;
  const { phase, score, pick, table, gain, exact, outcome } = view;
  const lights = matchLight(league, game.homeTeam.abbrev, game.awayTeam.abbrev);
  const on = { home: outcome !== "away", away: outcome !== "home" };
  const started = phase === "live" || phase === "finished";
  const status = started
    ? phase === "finished" && view.overtime
      ? shortStatus(view)
      : view.status
    : phase === "closed"
      ? view.status
      : whenLabel(game.startTimeUTC, today);

  const teams = [
    { side: "home", abbrev: game.homeTeam.abbrev, name: view.homeName, goals: score?.[0] },
    { side: "away", abbrev: game.awayTeam.abbrev, name: view.awayName, goals: score?.[1] },
  ] as const;

  return (
    <>
      <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-[26px] bg-night">
        <Split lights={lights} home={on.home ? 1 : 0} away={on.away ? 1 : 0} />
        <TopShade height={66} />
        <Ice style={{ left: "-30%", right: "-30%", bottom: "-3%", height: "44%", opacity: 0.85 }} />
        <span
          className="absolute inset-x-0 bottom-0 top-[60%]"
          style={{ background: "linear-gradient(180deg, transparent, rgba(7,8,10,0.84) 72%)" }}
        />
        <Rim radius={26} strong />
      </span>

      <span className="absolute inset-x-[18px] top-4 flex justify-between gap-3 whitespace-nowrap text-[15px] font-semibold leading-5 text-white">
        <span className="flex items-center gap-[7px]">
          {phase === "live" && <span className="live-dot" />}
          {status}
        </span>
        <span>{league === "nhl" ? "NHL" : "Magnus"}</span>
      </span>

      {score ? (
        <>
          {teams.map(({ side, abbrev, name, goals }) => {
            const edge = side === "home" ? "left" : "right";
            return (
              <span key={side} aria-hidden="true">
                <Crest
                  abbrev={abbrev}
                  side={side}
                  size={136}
                  className="glow absolute top-9"
                  style={{ [edge]: -6, filter: on[side] ? SHADOW : OFF }}
                />
                <span
                  className={`font-title absolute top-[168px] w-1/2 text-center leading-[17px] text-white ${
                    name.length > 12 ? "text-sm tracking-[-0.03em]" : "text-[15px]"
                  }`}
                  style={{ [edge]: 0, opacity: on[side] ? 1 : 0.66 }}
                >
                  {name}
                </span>
                <span
                  key={goals}
                  className="reflect drop absolute top-[186px]"
                  style={{ [edge]: 12, opacity: on[side] ? 1 : 0.42 }}
                >
                  <GoalDigits value={goals ?? 0} side={side} size="120px" />
                </span>
              </span>
            );
          })}
          <span className="absolute inset-x-[18px] bottom-4 flex items-end justify-between text-sm leading-[18px] text-[#d3d7de]">
            {pick ? (
              <>
                <span>
                  Ton prono
                  <span className="mt-1 flex items-center gap-1.5">
                    <PickTiles home={pick[0]} away={pick[1]} size="sm" />
                    {view.boosted && <Zap size={17} strokeWidth={2.4} aria-hidden="true" className="text-gold" />}
                  </span>
                </span>
                <span className="text-right">
                  {verdictOf(view)}
                  <span
                    className={`font-poster mt-1 flex h-[34px] items-center justify-end gap-[5px] text-[25px] ${
                      exact ? "text-gold" : gain ? "text-ink" : "text-mute"
                    }`}
                  >
                    {exact && <Target size={21} strokeWidth={2.3} aria-hidden="true" />}
                    {gain === null ? "…" : gain > 0 ? `+${gain} pts` : "0 pt"}
                  </span>
                </span>
              </>
            ) : (
              <span className="pb-2">Tu n’avais pas fait de prono.</span>
            )}
          </span>
        </>
      ) : (
        <>
          {teams.map(({ side, abbrev }) => (
            <Crest
              key={side}
              abbrev={abbrev}
              side={side}
              size={172}
              className="glow absolute"
              style={{
                ...(side === "home" ? { top: 44, left: -20 } : { top: 140, right: -20 }),
                filter: on[side] ? SHADOW : OFF,
              }}
            />
          ))}
          <span className="absolute inset-x-[18px] bottom-[17px] text-white">
            <span className="font-title flex justify-between gap-2 whitespace-nowrap text-base leading-[19px]">
              <span style={{ opacity: on.home ? 1 : 0.66 }}>{view.homeName}</span>
              <span style={{ opacity: on.away ? 1 : 0.66 }}>{view.awayName}</span>
            </span>
            {(table || pick) && (
              <span className="mt-[3px] flex min-h-[19px] items-center justify-between text-[15px] font-semibold leading-[19px]">
                <span style={{ opacity: on.home ? 1 : 0.66 }}>{table && `${table.points.home} pts`}</span>
                {pick && <PickTiles home={pick[0]} away={pick[1]} size="md" />}
                <span style={{ opacity: on.away ? 1 : 0.66 }}>{table && `${table.points.away} pts`}</span>
              </span>
            )}
          </span>
        </>
      )}
    </>
  );
}

// Ce que lit un lecteur d'écran à la place de l'affiche.
export function posterLabel({ item, view }: MatchRowData, today: string): string {
  const { score, pick, phase, gain } = view;
  return [
    `${view.homeName} contre ${view.awayName}`,
    score ? `${score[0]} à ${score[1]}` : null,
    phase === "open" ? whenLabel(item.game.startTimeUTC, today) : view.status,
    pick ? `ton prono ${pick[0]} à ${pick[1]}` : phase === "open" ? "prono à faire" : null,
    gain !== null ? `${gain} points` : null,
  ]
    .filter(Boolean)
    .join(", ");
}
