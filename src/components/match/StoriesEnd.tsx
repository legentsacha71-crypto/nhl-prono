"use client";

import { X } from "lucide-react";
import Crest from "@/components/relief/Crest";
import { BigNumber } from "@/components/relief/Digits";
import { Ice, Rim } from "@/components/relief/Arena";
import { matchLight } from "@/lib/light";
import { viewMatch, type MatchItem } from "@/lib/matchView";
import { mergePick, type LocalPicks } from "@/lib/picks";

// Fin des stories : tout ce qu'il y a à prendre ce soir, et le mur de mes
// pronos. Toucher une vignette y retourne.
export default function StoriesEnd({
  items,
  picks,
  now,
  onReview,
  onClose,
  onSeeMatches,
}: {
  items: MatchItem[];
  picks: LocalPicks;
  now: number;
  onReview: (index: number) => void;
  onClose: () => void;
  onSeeMatches: () => void;
}) {
  const wall = items
    .map((item, index) => {
      const prediction = mergePick(item.prediction, picks[item.game.id]);
      return { item, index, view: viewMatch({ ...item, prediction }, undefined, now) };
    })
    .filter(({ view }) => view.pick !== null);
  const total = wall.reduce((sum, { view }) => sum + (view.stakes ? view.stakes.basePoints + view.stakes.bonus : 0), 0);
  // Au-delà de six matchs, quatre petites vignettes par rangée.
  const small = wall.length > 6;
  const width = small ? "min(79px, calc((100vw - 57px) / 4))" : "107px";
  const crest = (ratio: number) => `calc(${width} * ${ratio})`;

  return (
    <div className="story relative mx-auto flex h-full w-full max-w-md flex-col overflow-hidden bg-night px-4 pb-[calc(env(safe-area-inset-bottom,0px)+18px)] pt-[calc(env(safe-area-inset-top,0px)+44px)]">
      <span
        aria-hidden="true"
        className="absolute -left-[20%] -right-[20%] -top-[60px] h-[380px]"
        style={{
          background:
            "radial-gradient(50% 50% at 50% 46%, rgba(255,194,58,0.42), rgba(255,150,20,0.13) 52%, transparent 100%)",
        }}
      />
      <span aria-hidden="true" className="mist absolute inset-x-0 top-0 h-[360px]" />
      <Ice style={{ left: -70, right: -70, top: 146, height: 170, opacity: 0.7 }} />

      <button
        type="button"
        onClick={onClose}
        aria-label="Fermer"
        className="absolute right-1 top-[calc(env(safe-area-inset-top,0px)+8px)] z-10 grid h-11 w-11 place-items-center"
      >
        <X size={26} strokeWidth={2.4} aria-hidden="true" />
      </button>

      {/* Le total prend la place libre au-dessus, et le mur défile s'il est long. */}
      <div className="relative flex min-h-[112px] flex-[1_1_auto] items-end justify-center pb-1">
        {total > 0 && (
          <BigNumber value={total} kind="gold" size={total > 999 ? 92 : 128} stagger className="short:scale-90" />
        )}
      </div>
      <h1 className="font-poster relative text-center text-[27px] leading-8">
        {total > 0 && <span className="sr-only">{total} </span>}
        {total > 0 ? "points à prendre" : "C’est fait"}
      </h1>
      <p className="relative mb-5 mt-1.5 text-center text-[17px] leading-[22px] text-soft">
        {total > 0 && "si tous tes scores sont exacts. "}
        Tu peux encore les changer avant le début des matchs.
      </p>

      <ul className="no-bar relative -mx-4 flex min-h-[100px] flex-[0_1_auto] flex-wrap content-start justify-center overflow-y-auto px-4 pb-4 pt-0.5" style={{ gap: small ? 8 : 11 }}>
        {wall.map(({ item, index, view }) => {
          const { league, game } = item;
          const lights = matchLight(league, game.homeTeam.abbrev, game.awayTeam.abbrev);
          const [home, away] = view.pick!;
          const draw = view.outcome === "draw";
          const side = view.outcome === "away" ? 1 : 0;
          const light = lights[side];
          return (
            <li key={game.id} className="flex-none">
              <button
                type="button"
                onClick={() => onReview(index)}
                aria-label={`${view.homeName} ${home}, ${view.awayName} ${away}\u00a0: changer ce prono`}
                className="tap relative block rounded-[18px]"
                style={{
                  width,
                  height: small ? 94 : 138,
                  boxShadow: `0 2px 0 #020304, 0 12px 26px -10px ${light[1]}`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 overflow-hidden rounded-[18px]"
                  style={{
                    background: draw
                      ? `linear-gradient(118deg, ${lights[0][1]} 10%, ${lights[0][2]} 49%, ${lights[1][2]} 51%, ${lights[1][1]} 92%)`
                      : `radial-gradient(90% 62% at 50% 34%, ${light[0]}, ${light[1]} 55%, ${light[2]} 100%)`,
                  }}
                >
                  <span className="mist absolute inset-0 opacity-70" />
                  <Rim radius={18} strong />
                </span>
                {draw ? (
                  <>
                    <Crest abbrev={game.homeTeam.abbrev} side="home" size={crest(0.58)} className="absolute left-0 top-[3%]" />
                    <Crest abbrev={game.awayTeam.abbrev} side="away" size={crest(0.58)} className="absolute right-0 top-[27%]" />
                  </>
                ) : (
                  <Crest
                    abbrev={side ? game.awayTeam.abbrev : game.homeTeam.abbrev}
                    side={side ? "away" : "home"}
                    size={crest(0.9)}
                    className="absolute left-[5%] top-[1%]"
                  />
                )}
                <span
                  className="font-poster absolute inset-x-0 bottom-[7px] text-center text-[21px] leading-[26px]"
                  style={{ textShadow: "0 2px 6px rgba(0,0,0,0.55)" }}
                >
                  {home}-{away}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <button type="button" onClick={onSeeMatches} className="btn-main tap relative mt-2 flex-none">
        Voir mes matchs
      </button>
    </div>
  );
}
