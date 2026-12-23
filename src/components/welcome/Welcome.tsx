/* eslint-disable @next/next/no-img-element -- voir Crest.tsx */
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Target } from "lucide-react";
import { Ice, Split, TopShade } from "@/components/relief/Arena";
import Crest from "@/components/relief/Crest";
import { GoalDigits } from "@/components/relief/Digits";
import { matchLight } from "@/lib/light";
import type { League } from "@/lib/matchDayTypes";
import { hapticTap } from "@/lib/native";
import { oddsTable, outcomeOf, stakesFor, type Odds } from "@/lib/odds";
import { wantPicks } from "@/lib/startPicks";
import { teamShortName } from "@/lib/teamNames";

// Première visite : le jeu se montre tout seul. Un doigt touche l'équipe qui
// gagne, le score tombe, les points arrivent ; deux matchs, un par
// championnat, en boucle. Puis un seul bouton, qui lance les pronos.

type Demo = { league: League; home: string; away: string; score: readonly [number, number]; odds: Odds };

// Des matchs d'exemple ; leurs points sont calculés comme les vrais.
const DEMOS: Demo[] = [
  { league: "nhl", home: "MTL", away: "BOS", score: [4, 3], odds: { home: 3, away: 2.9 } },
  { league: "magnus", home: "ROU", away: "GRE", score: [1, 2], odds: { home: 2.7, away: 3 } },
];

// 0 « Qui gagne ? », 1 le doigt touche une équipe, 2 le score tombe,
// 3 bon vainqueur, 4 score exact.
const DURATIONS = [1300, 560, 1300, 1400, 2800];
const LAST = DURATIONS.length - 1;

function useDemo() {
  const [{ step, game }, setDemo] = useState({ step: 0, game: 0 });
  useEffect(() => {
    // Sans animation : le résultat, une fois pour toutes.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm && step === LAST) return;
    const timer = setTimeout(
      () =>
        setDemo((d) =>
          calm
            ? { ...d, step: LAST }
            : d.step === LAST
              ? { step: 0, game: (d.game + 1) % DEMOS.length }
              : { ...d, step: d.step + 1 },
        ),
      calm ? 0 : DURATIONS[step],
    );
    return () => clearTimeout(timer);
  }, [step]);
  return { step, demo: DEMOS[game] };
}

export default function Welcome({ joined }: { joined: string | null }) {
  const router = useRouter();
  const { step, demo } = useDemo();
  const { league, home, away, score, odds } = demo;
  const stakes = stakesFor(oddsTable(odds), score[0], score[1])!;
  const shown = step >= 2;
  const outcome = outcomeOf(score[0], score[1]);
  const on = { home: !shown || outcome === "home", away: !shown || outcome === "away" };
  const exact = step === LAST;

  function go(picks: boolean) {
    void hapticTap();
    if (picks) wantPicks();
    router.replace("/");
  }

  const team = (side: "home" | "away") => {
    const abbrev = side === "home" ? home : away;
    return (
      <div className="relative h-full">
        <Crest
          abbrev={abbrev}
          side={side}
          size="var(--crest)"
          className={`absolute -top-1.5 ${side === "home" ? "left-0" : "right-0"}`}
          style={{
            filter: on[side] ? "drop-shadow(0 14px 14px rgba(0,0,0,0.42))" : "brightness(0.4) saturate(0.6)",
            transition: "filter 340ms",
          }}
        />
        <span
          className="glow font-title absolute inset-x-0 bottom-1 text-center text-lg leading-[22px]"
          style={{ opacity: on[side] ? 1 : 0.66 }}
        >
          {teamShortName(league, abbrev)}
        </span>
        {step === 1 && outcome === side && (
          <span className={`finger absolute top-[36%] ${side === "home" ? "left-[46%]" : "left-[54%]"}`} />
        )}
      </div>
    );
  };

  const digit = (side: "home" | "away") => (
    <span className="flex justify-center">
      {shown && (
        // Le score tombe, puis retombe en lettres d'or quand il est exact.
        <span
          key={`${home}-${exact}`}
          className="drop"
          style={{ opacity: exact || on[side] ? 1 : 0.4, filter: exact ? "drop-shadow(0 0 22px rgba(255,190,50,0.5))" : undefined }}
        >
          <GoalDigits value={score[side === "home" ? 0 : 1]} side={exact ? "gold" : side} size="var(--digit)" />
        </span>
      )}
    </span>
  );

  return (
    <main className="story-frame relative mx-auto flex h-dvh min-h-[560px] w-full max-w-md flex-col overflow-hidden">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[60%]">
        <Split lights={matchLight(league, home, away)} home={on.home ? 1 : 0} away={on.away ? 1 : 0} />
        <TopShade height="calc(env(safe-area-inset-top, 0px) + 60px)" />
      </span>
      <Ice style={{ left: -70, right: -70, top: "37.5%", height: 200, opacity: 0.62 }} />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 top-[45%]"
        style={{ background: "linear-gradient(180deg, transparent, var(--background) 104px)" }}
      />

      <button
        type="button"
        onClick={() => go(false)}
        className="absolute right-1 top-[calc(env(safe-area-inset-top,0px)+4px)] z-10 min-h-11 px-3 text-base font-semibold"
      >
        Passer
      </button>
      {joined && (
        <p className="absolute left-4 right-24 top-[calc(env(safe-area-inset-top,0px)+4px)] z-10 flex min-h-11 items-center gap-2 text-base font-semibold leading-5">
          <Check size={20} strokeWidth={2.8} aria-hidden="true" className="flex-none" />
          <span className="min-w-0">
            Te voilà dans «&nbsp;<span className="break-words">{joined}</span>&nbsp;»
          </span>
        </p>
      )}

      <div
        role="img"
        aria-label="Démonstration&nbsp;: on touche l’équipe qui gagne, le score s’affiche, les points tombent."
        className="relative flex min-h-0 flex-1 flex-col justify-center pt-[calc(env(safe-area-inset-top,0px)+40px)]"
      >
        <div className="grid h-[var(--teams)] flex-none grid-cols-2">
          {team("home")}
          {team("away")}
        </div>
        <div className="relative grid h-[var(--digit)] flex-none grid-cols-2 items-center px-4">
          {digit("home")}
          {digit("away")}
          {!shown && (
            <p className="font-poster absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[27px] leading-8">
              Qui gagne&nbsp;?
            </p>
          )}
        </div>
        {exact && (
          <img
            src="/3d/cible.webp"
            alt=""
            width={92}
            height={92}
            className="drop absolute left-1/2 top-1/2 -ml-[46px] h-[92px] w-[92px] drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)] short:-ml-9 short:h-[72px] short:w-[72px]"
          />
        )}
      </div>

      <div className="relative flex-none px-4 pb-[calc(env(safe-area-inset-bottom,0px)+18px)]">
        <h1 className="font-poster mb-3.5 text-[29px] leading-[34px] short:mb-2 short:text-[25px] short:leading-[29px]">
          Devine les scores de la nuit
        </h1>
        <ol className="mb-5 space-y-1.5 short:mb-3 short:space-y-0">
          <Step n={1} on={step < 3} text="Touche l’équipe qui gagne">
            {shown && `${score[0]}-${score[1]}`}
          </Step>
          <Step n={2} on={step === 3} text="Bon vainqueur">
            {step >= 3 && `+${stakes.basePoints} pts`}
          </Step>
          <Step n={3} on={exact} text="Score exact">
            {exact && (
              <span className="flex items-center gap-[5px] text-gold">
                <Target size={18} strokeWidth={2.3} aria-hidden="true" />+{stakes.bonus} pts
              </span>
            )}
          </Step>
        </ol>
        <button type="button" onClick={() => go(true)} className="btn-main tap">
          Faire mon premier prono
        </button>
        <p className="mt-3 text-center text-[15px] leading-5 text-mute">On compte le score après 60 minutes de jeu.</p>
      </div>
    </main>
  );
}

function Step({ n, on, text, children }: { n: number; on: boolean; text: string; children: ReactNode }) {
  return (
    <li
      className="flex h-[34px] items-center gap-3 transition-opacity duration-300 short:h-8"
      style={{ opacity: on ? 1 : 0.72 }}
    >
      <span
        className="relief font-title grid h-7 w-7 flex-none place-items-center rounded-full text-sm"
        style={{ background: "linear-gradient(180deg, #363a43, #1b1d23)" }}
      >
        {n}
      </span>
      <span className="flex-1 text-lg font-semibold leading-6">{text}</span>
      <span aria-hidden="true" className="font-title text-lg">
        {children}
      </span>
    </li>
  );
}
