"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Check, Info, Minus, Plus, Target, X, Zap } from "lucide-react";
import Crest from "@/components/relief/Crest";
import { DigitPreload, GoalDigits } from "@/components/relief/Digits";
import { Ice, Split, TopShade } from "@/components/relief/Arena";
import { matchLight, type Light } from "@/lib/light";
import { whenLabel, type MatchItem } from "@/lib/matchView";
import { teamShortName } from "@/lib/teamNames";
import { oddsTable, outcomeOf, stakesFor, USUAL_SCORES, type Outcome } from "@/lib/odds";
import { flushPicks, mergePick, retryPick, setPick, type LocalPick, type LocalPicks } from "@/lib/picks";
import { usePicks } from "@/lib/usePicks";
import { MAX_PREDICTED_SCORE } from "@/lib/predictionRules";
import { hapticTap } from "@/lib/native";

// Faire ses pronos en stories : un match par écran. Toucher l'équipe qui
// gagne pose le score le plus courant, le pavé l'ajuste, et on passe tout
// seul au match suivant. Chaque match est une face d'un cube qu'on fait
// tourner du doigt.

type Pair = readonly [number | null, number | null];
type Side = "home" | "away";

// Pause pour voir ses points, puis le match suivant.
const NEXT_DELAY_MS = 1900;
const SWIPE_PX = 56;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pairOf(item: MatchItem, local: LocalPick | undefined): Pair {
  // Un seul score choisi pour l'instant : l'autre est encore vide.
  if (local?.status === "draft") return [local.home, local.away];
  const prediction = mergePick(item.prediction, local);
  return prediction ? [prediction.home_score, prediction.away_score] : [null, null];
}

export function isPicked(item: MatchItem, picks: LocalPicks): boolean {
  const [home, away] = pairOf(item, picks[item.game.id]);
  return home !== null && away !== null;
}

function Key({
  value,
  on,
  light,
  label,
  onPress,
}: {
  value: number;
  on: boolean;
  light: Light;
  label: string;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onPress}
      className="tap font-poster h-[var(--key)] rounded-[14px] text-[21px]"
      style={
        on
          ? {
              background: `linear-gradient(180deg, rgba(255,255,255,0.42), rgba(255,255,255,0.06)), ${light[0]}`,
              color: "#08090b",
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.6), 0 2px 0 ${light[2]}, 0 0 24px ${light[1]}`,
            }
          : {
              background: "linear-gradient(180deg, #2b2e36, #1a1c22)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14), 0 2px 0 #020304, 0 6px 14px rgba(0,0,0,0.45)",
            }
      }
    >
      {value}
    </button>
  );
}

function Keypad({
  name,
  value,
  light,
  onSet,
}: {
  name: string;
  value: number | null;
  light: Light;
  onSet: (value: number) => void;
}) {
  const key = (n: number) => (
    <Key
      key={n}
      value={n}
      on={value === n}
      light={light}
      label={`${n} ${n > 1 ? "buts" : "but"}, ${name}`}
      onPress={() => onSet(n)}
    />
  );
  const step = (delta: number) => (
    <button
      type="button"
      aria-label={`Un but de ${delta > 0 ? "plus" : "moins"}, ${name}`}
      onClick={() =>
        onSet(value === null ? (delta > 0 ? 1 : 0) : Math.min(MAX_PREDICTED_SCORE, Math.max(0, value + delta)))
      }
      className="tap relief grid h-[var(--key)] place-items-center rounded-[14px] text-soft"
      style={{ background: "linear-gradient(180deg, #1b1d23, #101216)" }}
    >
      {delta > 0 ? (
        <Plus size={20} strokeWidth={2.8} aria-hidden="true" />
      ) : (
        <Minus size={20} strokeWidth={2.8} aria-hidden="true" />
      )}
    </button>
  );
  return (
    <div role="group" aria-label={`Buts, ${name}`} className="grid grid-cols-3 gap-1.5">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(key)}
      {step(-1)}
      {key(0)}
      {step(1)}
    </div>
  );
}

function BigScore({ value, side, dim, drops }: { value: number | null; side: Side; dim: boolean; drops: number }) {
  if (value === null) return null;
  return (
    <span
      key={drops}
      className={`reflect transition-opacity duration-300 ${drops > 0 ? "drop" : ""}`}
      style={{ opacity: dim ? 0.4 : 1 }}
    >
      <GoalDigits value={value} side={side} size="var(--digit)" />
    </span>
  );
}

function Fact({ label, right = false, children }: { label: string; right?: boolean; children: ReactNode }) {
  return (
    <span className={`text-[15px] leading-[19px] text-mute ${right ? "text-right" : ""}`}>
      {label}
      <span
        className={`font-title flex items-center gap-[5px] text-[19px] leading-[25px] text-ink ${
          right ? "justify-end" : ""
        }`}
      >
        {children}
      </span>
    </span>
  );
}

function Face({
  item,
  pair,
  drops,
  onScore,
  onOutcome,
}: {
  item: MatchItem;
  pair: Pair;
  // Nombre de fois où chaque score a été posé : relance la chute du chiffre.
  drops: { home: number; away: number };
  onScore: (home: number | null, away: number | null) => void;
  onOutcome: (outcome: Outcome) => void;
}) {
  const { game, league } = item;
  const lights = matchLight(league, game.homeTeam.abbrev, game.awayTeam.abbrev);
  const [home, away] = pair;
  const complete = home !== null && away !== null;
  const outcome = complete ? outcomeOf(home, away) : null;
  const table = oddsTable(item.odds);
  const stakes = complete ? stakesFor(table, home, away) : null;
  const times = item.prediction?.boosted ? 2 : 1;
  const names = {
    home: teamShortName(league, game.homeTeam.abbrev, game.homeTeam.name),
    away: teamShortName(league, game.awayTeam.abbrev, game.awayTeam.name),
  };
  const on = { home: outcome !== "away", away: outcome !== "home" };
  const percent = (o: Outcome) => (table ? `${Math.round(table.chances[o] * 100)} %` : "");

  const team = (side: Side) => {
    const abbrev = side === "home" ? game.homeTeam.abbrev : game.awayTeam.abbrev;
    return (
      <button
        type="button"
        onClick={() => onOutcome(side)}
        aria-label={`Victoire ${names[side]}${table ? `, ${table.points[side]} points` : ""}`}
        className="relative h-full text-white"
      >
        <span className={`side-crest absolute -top-1.5 ${side === "home" ? "left-0" : "right-0"}`}>
          <Crest
            abbrev={abbrev}
            side={side}
            size="var(--crest)"
            style={{
              filter: on[side] ? "drop-shadow(0 14px 14px rgba(0,0,0,0.42))" : "brightness(0.4) saturate(0.6)",
              transition: "filter 340ms",
            }}
          />
        </span>
        <span
          className="glow absolute inset-x-0 bottom-0 text-center"
          style={{ opacity: on[side] ? 1 : 0.66 }}
        >
          <span className="font-title block whitespace-nowrap text-[17px] leading-[21px]">{names[side]}</span>
          {table && <span className="block font-semibold leading-5">{table.points[side]} pts</span>}
        </span>
      </button>
    );
  };

  return (
    <>
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[63%]">
        <Split lights={lights} home={on.home ? 1 : 0} away={on.away ? 1 : 0} />
        <TopShade height="calc(env(safe-area-inset-top, 0px) + 88px)" />
      </span>
      <Ice style={{ left: -70, right: -70, top: "40%", height: 200, opacity: 0.62 }} />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 top-[46%]"
        style={{ background: "linear-gradient(180deg, transparent, var(--background) 118px)" }}
      />

      <div className="absolute inset-0 flex flex-col pt-[calc(env(safe-area-inset-top,0px)+54px)] pb-[calc(env(safe-area-inset-bottom,0px)+var(--cta)+var(--gap)+14px)]">
        <div className="grid h-[var(--teams)] flex-none grid-cols-2">
          {team("home")}
          {team("away")}
        </div>

        <div className="relative grid min-h-[var(--digit)] flex-1 grid-cols-[1fr_92px_1fr] items-center px-1.5">
          {home === null && away === null && (
            <p className="absolute inset-x-0 top-3 text-center short:hidden">
              <span className="font-poster block text-[27px] leading-8">Qui gagne&nbsp;?</span>
              <span className="mt-0.5 block text-base leading-5 text-[#dde0e6]">Touche une équipe ou choisis le score</span>
            </p>
          )}
          <span className="flex justify-center">
            <BigScore value={home} side="home" dim={!on.home} drops={drops.home} />
          </span>
          <button
            type="button"
            onClick={() => onOutcome("draw")}
            aria-label={`Match nul après 60 minutes${table ? `, ${table.points.draw} points` : ""}`}
            aria-pressed={outcome === "draw"}
            className={`tap relative h-[76px] w-[92px] ${
              home === null && away === null ? "translate-y-7 short:translate-y-0" : ""
            }`}
            style={{ color: outcome === "draw" ? "#0a0c10" : undefined }}
          >
            <PuckImage on={outcome === "draw"} />
            <span className="absolute inset-x-0 top-[18px] text-center text-sm font-semibold leading-[15px]">
              Nul
              {table && (
                <>
                  <br />
                  {table.points.draw} pts
                </>
              )}
            </span>
          </button>
          <span className="flex justify-center">
            <BigScore value={away} side="away" dim={!on.away} drops={drops.away} />
          </span>
        </div>

        <div className="grid flex-none grid-cols-2 gap-[18px] px-3">
          <Keypad name={names.home} value={home} light={lights[0]} onSet={(n) => onScore(n, away)} />
          <Keypad name={names.away} value={away} light={lights[1]} onSet={(n) => onScore(home, n)} />
        </div>

        <div className="mt-[var(--gap)] h-[var(--points)] flex-none px-[18px]">
          {complete ? (
            stakes ? (
              <div className="flex justify-between">
                <Fact label={outcome === "draw" ? "Nul après 60 minutes" : "Bon vainqueur"}>
                  {times > 1 && <Zap size={17} strokeWidth={2.4} aria-hidden="true" className="text-gold" />}
                  {stakes.basePoints * times} pts
                </Fact>
                <Fact label="Score exact" right>
                  <span className="flex items-center gap-[5px] text-gold">
                    <Target size={18} strokeWidth={2.3} aria-hidden="true" />+{stakes.bonus * times} pts
                  </span>
                </Fact>
              </div>
            ) : (
              <p className="text-center text-[15px] leading-5 text-mute">
                On compte le score après 60 minutes de jeu.
              </p>
            )
          ) : table ? (
            <div className="grid grid-cols-3">
              <Fact label="Chances">{percent("home")}</Fact>
              <span className="text-center text-[15px] leading-[19px] text-mute">
                Nul
                <span className="font-title block text-[19px] leading-[25px] text-ink">{percent("draw")}</span>
              </span>
              <Fact label="Chances" right>
                {percent("away")}
              </Fact>
            </div>
          ) : (
            <p className="text-center text-[15px] leading-5 text-mute">Touche une équipe ou choisis le score.</p>
          )}
        </div>
      </div>
    </>
  );
}

function PuckImage({ on }: { on: boolean }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- voir Crest.tsx */
    <img
      src={on ? "/3d/palet-on.webp" : "/3d/palet.webp"}
      alt=""
      width={96}
      height={96}
      draggable={false}
      className="absolute -left-0.5 -top-2.5 h-24 w-24 max-w-none drop-shadow-[0_8px_8px_rgba(0,0,0,0.55)]"
    />
  );
}

export default function Stories({
  items,
  start,
  editing,
  today,
  onClose,
  onDone,
  onInfo,
}: {
  items: MatchItem[];
  start: number;
  // Ouvert sur un match déjà pronostiqué : on corrige, on ne déroule pas.
  editing: boolean;
  today: string;
  onClose: () => void;
  // Dernier match passé.
  onDone: () => void;
  onInfo?: (item: MatchItem) => void;
}) {
  const picks = usePicks();
  const [index, setIndex] = useState(start);
  // Compte à rebours vers le match suivant en cours.
  const [armed, setArmed] = useState(false);
  const [drops, setDrops] = useState<Record<number, { home: number; away: number }>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cube = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  // Vrai juste après un glissement : le relâchement ne doit rien toucher.
  const swiped = useRef(false);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      flushPicks();
    };
  }, []);

  function disarm() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setArmed(false);
  }

  function goTo(next: number) {
    disarm();
    flushPicks();
    if (next >= items.length) onDone();
    else setIndex(Math.max(0, next));
  }

  const item = items[index];
  const pair = pairOf(item, picks[item.game.id]);
  const status = picks[item.game.id]?.status;
  const complete = pair[0] !== null && pair[1] !== null;
  const last = index + 1 >= items.length;

  function choose(home: number | null, away: number | null) {
    if (swiped.current) return;
    disarm();
    void hapticTap();
    setDrops((d) => {
      const before = d[item.game.id] ?? { home: 0, away: 0 };
      return {
        ...d,
        [item.game.id]: {
          home: before.home + (home !== null && home !== pair[0] ? 1 : 0),
          away: before.away + (away !== null && away !== pair[1] ? 1 : 0),
        },
      };
    });
    if (!setPick({ id: item.game.id, startTimeUTC: item.game.startTimeUTC }, home, away)) return;
    if (home === null || away === null || editing || calm()) return;
    setArmed(true);
    timer.current = setTimeout(() => goTo(index + 1), NEXT_DELAY_MS);
  }

  function chooseOutcome(outcome: Outcome) {
    // Déjà l'issue choisie : on garde le score, et on confirme.
    if (complete && outcomeOf(pair[0]!, pair[1]!) === outcome) {
      choose(pair[0], pair[1]);
      return;
    }
    const [home, away] = (oddsTable(item.odds)?.usual ?? USUAL_SCORES)[outcome];
    choose(home, away);
  }

  const turn = (degrees: number) => `translateZ(calc(var(--w) / -2)) rotateY(${degrees}deg)`;

  function onPointerDown(e: PointerEvent) {
    drag.current = { x: e.clientX, moved: false };
    swiped.current = false;
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 9) return;
      d.moved = true;
      swiped.current = true;
      disarm();
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const el = cube.current;
    if (!el) return;
    // Au bord, le cube résiste.
    const edge = (index === 0 && dx > 0) || (last && dx < 0);
    el.style.transition = "none";
    el.style.transform = turn(index * -90 + ((edge ? dx / 3 : dx) / el.offsetWidth) * 90);
  }
  function onPointerUp(e: PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    const dx = e.clientX - d.x;
    const next = Math.abs(dx) > SWIPE_PX ? Math.min(items.length - 1, Math.max(0, index - Math.sign(dx))) : index;
    if (cube.current) {
      cube.current.style.transition = "";
      cube.current.style.transform = turn(next * -90);
    }
    if (next !== index) goTo(next);
    setTimeout(() => {
      swiped.current = false;
    }, 60);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mes pronos"
      className="story story-frame relative mx-auto h-full w-full max-w-md touch-pan-y select-none overflow-hidden bg-night"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="absolute inset-0" style={{ perspective: 1200, perspectiveOrigin: "50% 44%" }}>
        <div ref={cube} className="cube" style={{ transform: turn(index * -90) }}>
          {items.map((it, k) => {
            if (Math.abs(k - index) > 1) return null;
            return (
              <section
                key={it.game.id}
                className="cube-face"
                aria-hidden={k !== index}
                inert={k !== index}
                style={{ transform: `rotateY(${k * 90}deg) translateZ(calc(var(--w) / 2))` }}
              >
                <Face
                  item={it}
                  pair={pairOf(it, picks[it.game.id])}
                  drops={drops[it.game.id] ?? { home: 0, away: 0 }}
                  onScore={choose}
                  onOutcome={chooseOutcome}
                />
              </section>
            );
          })}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="absolute inset-x-3 top-[calc(env(safe-area-inset-top,0px)+10px)] flex gap-1"
      >
        {items.map((it, k) => {
          const filled = k < index || (k === index && complete);
          return (
            <span key={it.game.id} className="h-[3px] flex-1 overflow-hidden rounded-sm bg-white/30">
              <span
                className="block h-full w-full origin-left bg-white"
                style={{
                  transform: filled ? "scaleX(1)" : k === index ? "scaleX(0.12)" : "scaleX(0)",
                  animation: k === index && armed ? `fill-bar ${NEXT_DELAY_MS}ms linear` : undefined,
                }}
              />
            </span>
          );
        })}
      </div>

      <div className="absolute left-4 right-1 top-[calc(env(safe-area-inset-top,0px)+15px)] flex h-11 items-center">
        <span className="font-semibold">{whenLabel(item.game.startTimeUTC, today)}</span>
        {items.length > 1 && (
          <span className="ml-2 text-white/85">
            {index + 1} sur {items.length}
          </span>
        )}
        <span role="status" className="ml-auto flex items-center pr-1 text-[15px] font-semibold">
          {status === "saved" && complete && (
            <>
              <Check size={20} strokeWidth={2.6} aria-hidden="true" />
              <span className="sr-only">Enregistré</span>
            </>
          )}
        </span>
        {onInfo && (
          <button
            type="button"
            aria-label="Infos du match"
            onClick={() => {
              disarm();
              onInfo(item);
            }}
            className="grid h-11 w-11 place-items-center"
          >
            <Info size={23} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
        <button type="button" aria-label="Fermer" onClick={onClose} className="grid h-11 w-11 place-items-center">
          <X size={26} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>

      <div className="absolute inset-x-4 bottom-[calc(env(safe-area-inset-bottom,0px)+14px)]">
        {(status === "error" || status === "locked") && (
          <p
            role="alert"
            className="absolute inset-x-0 bottom-full mb-2 rounded-2xl bg-[#2a2e36] px-4 py-2.5 text-center text-base font-semibold text-alert"
          >
            {status === "locked" ? (
              "Le match a commencé, ton prono est bloqué."
            ) : (
              <button
                type="button"
                className="min-h-6"
                onClick={() => retryPick({ id: item.game.id, startTimeUTC: item.game.startTimeUTC })}
              >
                Pas enregistré. Touche pour réessayer.
              </button>
            )}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            if (swiped.current) return;
            if (editing) {
              flushPicks();
              onClose();
            } else goTo(index + 1);
          }}
          className={`tap w-full ${complete ? "btn-main" : "btn-soft"}`}
          style={{ height: "var(--cta)", minHeight: 0 }}
        >
          {editing ? "C’est bon" : complete ? (last ? "Terminer" : "Match suivant") : "Passer ce match"}
        </button>
      </div>
      <DigitPreload />
    </div>
  );
}
