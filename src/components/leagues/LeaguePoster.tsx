import type { CSSProperties, ReactNode } from "react";
import PendingLink from "@/components/PendingLink";
import { Ice, Rim } from "@/components/relief/Arena";
import { Digit } from "@/components/relief/Digits";
import Puck from "@/components/relief/Puck";
import type { CompetitionChoice } from "@/lib/competitionChoice";
import { formatPoints } from "@/lib/formatPoints";
import { lit, playerLight, rivalLight } from "@/lib/light";
import { ordinal, placePlayers, type PlayerPoints } from "@/lib/playerPoints";

// L'affiche d'une ligue : à la lumière de celui qui la mène, avec ma place en
// relief et tous ses membres lancés sur la glace, le premier devant.

const PUCK = 40;
// Piste, en pixels d'une affiche de 351 px : les palets s'y chevauchent au
// plus de 16 px.
const TRACK = 283;
const STEP = 24;
const SHOWN = 10;

const IN: Record<CompetitionChoice, string> = { tout: "", nhl: " en NHL", magnus: " en Magnus" };

export default function LeaguePoster({
  name,
  href,
  players,
  me,
  since,
  choice,
  note,
}: {
  name: string;
  href: string;
  players: PlayerPoints[];
  me: string;
  since: string;
  choice: CompetitionChoice;
  // Sous le nom (nouveaux messages).
  note?: ReactNode;
}) {
  const placed = placePlayers(players, "total", choice);
  const at = placed.findIndex((p) => p.player.id === me);
  if (at < 0) return null;
  const mine = placed[at].player.favorite;
  const lightOf = (p: PlayerPoints) => (p.id === me ? playerLight(mine) : rivalLight(mine, p.favorite));
  const best = placed[0].points;
  const alone = placed.length === 1;
  const rank = placed[at].rank;
  const digits = [...String(rank)];
  const light = lightOf(placed[0].player);

  // Au-delà de dix, les premiers et moi.
  const shown = placed.length > SHOWN && at >= SHOWN ? [...placed.slice(0, SHOWN - 1), placed[at]] : placed.slice(0, SHOWN);
  const spots: number[] = [];
  shown.forEach((p, i) => {
    const room = (shown.length - 1 - i) * STEP;
    const x = best > 0 ? (p.points / best) * TRACK : 0;
    spots.push(Math.max(room, i ? Math.min(x, spots[i - 1] - STEP) : x));
  });

  const { big, small } = summary(placed, at, alone);
  return (
    <PendingLink
      href={href}
      aria-label={`${name}, ${alone ? "personne d’autre pour l’instant" : best > 0 ? `tu es ${ordinal(rank)} sur ${placed.length}${IN[choice]}` : `${placed.length} joueurs`}`}
      className="tap relative mx-3 mb-3.5 block h-[226px] rounded-[26px]"
      style={{ boxShadow: `0 3px 0 #020304, 0 18px 34px -16px ${light[1]}` }}
    >
      <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-[26px]" style={{ background: lit(light, 76) }}>
        <span className="mist absolute inset-x-0 bottom-[20%] top-0" />
        <Ice style={{ left: "-20%", right: "-20%", top: 104, height: 130, opacity: 0.8 }} />
        <span
          className="absolute inset-x-0 bottom-0 top-[56%]"
          style={{ background: "linear-gradient(180deg, transparent, rgba(7,8,10,0.86) 68%)" }}
        />
        <Rim radius={26} strong />
      </span>
      <span className="absolute left-[18px] right-[130px] top-[17px]">
        <span
          className="font-poster line-clamp-tight leading-[1.17] [overflow-wrap:anywhere]"
          style={{ fontSize: name.length > 24 ? 16 : name.length > 16 ? 18 : name.length > 11 ? 21 : 25 }}
        >
          {name}
        </span>
        <span className="mt-0.5 block truncate text-base leading-5 text-[#f0f2f5]">
          {placed.length > 1 ? `${placed.length} joueurs` : "1 joueur"}, {since}
        </span>
        {note}
      </span>
      {best > 0 && !alone && (
        <span aria-hidden="true" className="absolute -right-0.5 top-0 flex h-[126px] items-center">
          {digits.map((d, i) => (
            <Digit
              key={i}
              value={d}
              kind={rank === 1 ? "gold" : "home"}
              size={digits.length > 1 ? 80 : 126}
              className={`reflect ${i ? "-ml-4" : ""}`}
            />
          ))}
        </span>
      )}
      <span
        aria-hidden="true"
        className="absolute inset-x-[18px] bottom-[62px] h-px"
        style={{ background: "linear-gradient(90deg, rgba(255,255,255,0.05), rgba(255,255,255,0.5))" }}
      />
      {/* overflow-hidden : ce qui porte un palet dépasse de l'écran à droite. */}
      <span aria-hidden="true" className="absolute inset-x-0 bottom-[58px] h-10 overflow-hidden">
        <span className="absolute inset-y-0 left-3.5" style={{ right: 14 + PUCK }}>
          {shown.map(({ player }, i) => {
            const f = spots[i] / TRACK;
            const roll = `${(0.55 + spots[i] / 700).toFixed(2)}s ${(0.05 * (shown.length - i)).toFixed(2)}s cubic-bezier(0.3, 0.7, 0.2, 1) backwards`;
            return (
              // Le palet part de la ligne de départ et roule jusqu'à sa place.
              <span
                key={player.id}
                className="moves absolute inset-0"
                style={{ zIndex: shown.length - i, transform: `translateX(${f * 100}%)`, animation: `puck-roll ${roll}` }}
              >
                <Puck
                  name={player.name}
                  avatarUrl={player.avatarUrl}
                  light={lightOf(player)}
                  size={PUCK}
                  innerClassName="moves"
                  innerStyle={{
                    animation: `puck-spin ${roll}`,
                    ...({ "--from-r": `${Math.round((-spots[i] / (Math.PI * PUCK)) * 360)}deg` } as CSSProperties),
                  }}
                />
              </span>
            );
          })}
        </span>
      </span>
      <span className="absolute inset-x-[18px] bottom-4 flex items-baseline gap-[7px] text-[17px] font-semibold leading-6">
        <span className="font-title whitespace-nowrap text-xl leading-6">{big}</span>
        <span className="min-w-0 truncate">{small}</span>
      </span>
    </PendingLink>
  );
}

function summary(placed: ReturnType<typeof placePlayers>, at: number, alone: boolean): { big: string; small: string } {
  if (alone) return { big: "Invite", small: "tes potes pour lancer la course" };
  if (placed[0].points === 0) return { big: "Départ\u00a0!", small: "Tout le monde est à 0" };
  const rival = placed[at === 0 ? 1 : at - 1];
  const gap = Math.abs(placed[at].points - rival.points);
  if (gap === 0) return { big: "Égalité", small: `avec ${rival.player.name}` };
  return { big: `${formatPoints(gap)} pts`, small: `${at === 0 ? "devant" : "derrière"} ${rival.player.name}` };
}
