"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { submitStanleyCupPick, submitTopScorerPick } from "@/app/profil/actions";
import BetSheet from "@/components/profile/BetSheet";
import { Ice, Rim } from "@/components/relief/Arena";
import Crest from "@/components/relief/Crest";
import { formatPoints } from "@/lib/formatPoints";
import { lit, NO_TEAM_LIGHT, teamLight, unlit } from "@/lib/light";
import { hapticSuccess } from "@/lib/native";
import { BET_OPTIONS, type BetKind, type BetOption, type SeasonBet } from "@/lib/seasonBets";

const TITLES: Record<BetKind, string> = { cup: "Coupe Stanley", scorer: "Meilleur buteur" };
const SAVE = { cup: submitStanleyCupPick, scorer: submitTopScorerPick };

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });

// Mes paris de la saison, côte à côte. Avant le début de la saison, on les
// choisit en touchant la carte.
export default function SeasonBets({ bets, mine = true }: { bets: SeasonBet[]; mine?: boolean }) {
  // Choix faits ici, montrés tout de suite.
  const [chosen, setChosen] = useState<Partial<Record<BetKind, BetOption>>>({});
  const [choosing, setChoosing] = useState<BetKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const pickOf = (bet: SeasonBet) => chosen[bet.kind] ?? bet.pick;

  function choose(kind: BetKind, option: BetOption) {
    setChoosing(null);
    setError(null);
    const before = chosen[kind];
    setChosen((c) => ({ ...c, [kind]: option }));
    startTransition(async () => {
      const result = await SAVE[kind](option.id).catch(() => ({ error: "Pas de réseau, réessaie." }));
      if (result.error) {
        setError(result.error);
        setChosen((c) => ({ ...c, [kind]: before }));
      } else {
        void hapticSuccess();
      }
    });
  }

  const open = bets.find((b) => b.state === "open");
  const editing = bets.find((b) => b.kind === choosing);
  const note = open
    ? `Tu peux changer jusqu’au ${DAY.format(new Date(open.lockAt))}. Plus ton choix est osé, plus il rapporte.`
    : bets.some((b) => b.state === "locked")
      ? "Choix bloqués depuis le début de la saison."
      : null;

  return (
    <>
      <div className="mx-3 grid grid-cols-2 gap-3">
        {bets.map((bet) =>
          bet.state === "open" && mine ? (
            <button
              key={bet.kind}
              type="button"
              aria-label={`${TITLES[bet.kind]}\u00a0: ${pickOf(bet)?.label ?? "à choisir"}. ${pickOf(bet) ? "Changer" : "Choisir"}`}
              onClick={() => setChoosing(bet.kind)}
              className="tap block text-left"
            >
              <Card bet={bet} pick={pickOf(bet)} />
            </button>
          ) : (
            <Card key={bet.kind} bet={bet} pick={pickOf(bet)} />
          ),
        )}
      </div>
      {error && (
        <p role="alert" className="mx-4 mt-2.5 text-base leading-[21px] text-alert">
          {error}
        </p>
      )}
      {mine && note && <p className="mx-4 mt-2.5 text-[15px] leading-5 text-mute">{note}</p>}
      {editing && (
        <BetSheet
          kind={editing.kind}
          pick={pickOf(editing)}
          onChoose={(option) => choose(editing.kind, option)}
          onClose={() => setChoosing(null)}
        />
      )}
    </>
  );
}

function Card({ bet, pick }: { bet: SeasonBet; pick: BetOption | null }) {
  const light = pick?.team ? teamLight("nhl", pick.team) : NO_TEAM_LIGHT;
  const won = bet.state === "resolved" && bet.earned > 0;
  const lost = bet.state === "resolved" && !won;
  return (
    <span
      className="relative isolate block h-[196px] overflow-hidden rounded-[22px]"
      style={{
        background: pick && !lost ? lit(light, 50) : unlit(light),
        boxShadow: `0 3px 0 #020304, 0 16px 30px -18px ${pick && !lost ? light[1] : "#000"}`,
      }}
    >
      <span aria-hidden="true" className="absolute inset-0 -z-10">
        <span className="mist absolute inset-0" style={{ opacity: pick && !lost ? 1 : 0.2 }} />
        <Ice style={{ left: "-30%", right: "-30%", top: 84, height: 112, opacity: 0.7 }} />
        <span
          className="absolute inset-x-0 bottom-0 top-[48%]"
          style={{ background: "linear-gradient(180deg, transparent, rgba(7,8,10,0.88) 74%)" }}
        />
      </span>
      <Rim radius={22} strong />
      {pick?.team ? (
        <Crest
          abbrev={pick.team}
          side="home"
          size={118}
          lazy
          className="mx-auto mt-0.5"
          style={{ filter: `drop-shadow(0 12px 12px rgba(0,0,0,0.42))${lost ? " brightness(0.45) saturate(0.6)" : ""}` }}
        />
      ) : (
        bet.state === "open" && (
          <span
            aria-hidden="true"
            className="mx-auto mt-9 grid h-14 w-14 place-items-center rounded-full bg-white/7 shadow-[inset_0_0_0_2px_rgba(255,255,255,0.32)]"
          >
            <Plus size={26} strokeWidth={2.6} />
          </span>
        )
      )}
      <span className="absolute bottom-3 left-3.5 right-2.5">
        <span className="block text-[15px] leading-[19px] text-[#e8eaee]">{TITLES[bet.kind]}</span>
        <span className="font-title block truncate text-lg leading-[23px]">
          {pick?.short ?? (bet.state === "open" ? "À choisir" : "Pas de choix")}
        </span>
        <span className={`block text-[15px] font-semibold leading-[19px] ${won ? "text-gold" : ""}`}>
          {!pick
            ? bet.state === "open"
              ? `jusqu’à +${Math.max(...BET_OPTIONS[bet.kind].map((o) => o.points))} pts`
              : " "
            : won
              ? `+${formatPoints(bet.earned)} pts`
              : lost
                ? `C’était ${bet.winner}`
                : `+${formatPoints(pick.points)} pts si c’est bon`}
        </span>
      </span>
    </span>
  );
}
