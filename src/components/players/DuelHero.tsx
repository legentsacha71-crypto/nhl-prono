import BackLink from "@/components/BackLink";
import { Ice, Split, TopShade } from "@/components/relief/Arena";
import Puck from "@/components/relief/Puck";
import Ring from "@/components/relief/Ring";
import { fitText } from "@/lib/fitText";
import { formatPoints } from "@/lib/formatPoints";
import { playerLight, rivalLight, type Light } from "@/lib/light";
import { ordinal, pointsOf, type PlayerPoints } from "@/lib/playerPoints";
import type { PickCounts } from "@/lib/playedPicks";
import { getRingForPoints } from "@/lib/profileRings";

export type DuelSide = { player: PlayerPoints; rank: number; counts: PickCounts };

// Face-à-face : moi contre un autre joueur, comme sur l'affiche d'un match.
// Celui qui mène est en pleine lumière.
export default function DuelHero({ me, them, total }: { me: DuelSide; them: DuelSide; total: number }) {
  const mine = pointsOf(me.player, "total", "tout");
  const theirs = pointsOf(them.player, "total", "tout");
  const lights: [Light, Light] = [
    playerLight(me.player.favorite),
    rivalLight(me.player.favorite, them.player.favorite),
  ];
  const gap = Math.abs(mine - theirs);
  const percent = ({ played, good }: PickCounts) => (played > 0 ? Math.round((good / played) * 100) : 0);
  const lines: { label: string; a: number; b: number; show: (n: number) => string }[] = [
    {
      label: "Cette semaine",
      a: pointsOf(me.player, "week", "tout"),
      b: pointsOf(them.player, "week", "tout"),
      show: (n) => (n > 0 ? `+${formatPoints(n)}` : "0"),
    },
    { label: "NHL", a: me.player.nhl, b: them.player.nhl, show: formatPoints },
    { label: "Magnus", a: me.player.magnus, b: them.player.magnus, show: formatPoints },
    { label: "Bons vainqueurs", a: percent(me.counts), b: percent(them.counts), show: (n) => `${n} %` },
    { label: "Scores exacts", a: me.counts.exact, b: them.counts.exact, show: formatPoints },
  ];

  return (
    <section aria-label="Comparaison" className="relative isolate">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[560px] overflow-hidden">
        <Split lights={lights} home={mine >= theirs ? 0.95 : 0.4} away={theirs >= mine ? 0.95 : 0.4} />
        <TopShade height={88} />
        <span
          className="absolute inset-x-0 top-[184px] h-[210px]"
          style={{
            background: "linear-gradient(180deg, transparent, rgba(7,8,10,0.34) 24%, rgba(7,8,10,0.34) 60%, transparent)",
          }}
        />
        <Ice style={{ left: -70, right: -70, top: 270, height: 200, opacity: 0.6 }} />
        <span
          className="absolute inset-x-0 bottom-0 top-[330px]"
          style={{ background: "linear-gradient(180deg, transparent, #07080a 120px)" }}
        />
      </span>

      <div className="flex h-14 items-center pl-0.5">
        <BackLink href="/ranking" label="Retour" />
        <h1 className="text-[17px] font-semibold leading-[22px]">
          Face-à-face<span className="sr-only"> avec {them.player.name}</span>
        </h1>
      </div>

      <div className="flex">
        <Side side={me} light={lights[0]} points={mine} ahead={mine >= theirs} total={total} delay="100ms" />
        <Side side={them} light={lights[1]} points={theirs} ahead={theirs >= mine} total={total} delay="200ms" />
      </div>

      <p className="font-title mt-7 px-4 text-center text-lg leading-6">
        {gap === 0
          ? "Égalité parfaite"
          : mine > theirs
            ? `Tu as ${formatPoints(gap)} pts d’avance`
            : `Il te manque ${formatPoints(gap)} pts`}
      </p>

      <dl className="mx-4 mt-3">
        {lines.map(({ label, a, b, show }) => (
          <div key={label} className="grid h-[50px] grid-cols-[1fr_auto_1fr] items-center border-b border-line">
            <dd className={`font-title order-1 text-[19px] ${a >= b ? "text-ink" : "text-mute"}`}>
              <span className="sr-only">Toi&nbsp;: </span>
              {show(a)}
            </dd>
            <dt className="order-2 text-base text-mute">{label}</dt>
            <dd className={`font-title order-3 text-right text-[19px] ${b >= a ? "text-ink" : "text-mute"}`}>
              <span className="sr-only">{them.player.name}&nbsp;: </span>
              {show(b)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Side({
  side: { player, rank },
  light,
  points,
  ahead,
  total,
  delay,
}: {
  side: DuelSide;
  light: Light;
  points: number;
  ahead: boolean;
  total: number;
  delay: string;
}) {
  return (
    <div className="w-1/2 min-w-0 px-1.5 text-center">
      <Ring
        tier={getRingForPoints(points)}
        size={146}
        className="drop mx-auto"
        style={{ animationDuration: "440ms", animationDelay: delay }}
      >
        <Puck name={player.name} avatarUrl={player.avatarUrl} light={light} size={114} eager />
      </Ring>
      <p
        className="font-title mt-2 truncate leading-6"
        // Un pseudo de 20 caractères tient dans une demi-page.
        style={fitText(player.name, 164, 19)}
      >
        {player.name}
      </p>
      <p className="text-base leading-5 text-[#e8eaee]">
        {ordinal(rank)} sur {formatPoints(total)}
      </p>
      <p
        className="score font-poster mt-3.5 whitespace-nowrap text-[34px] leading-[42px]"
        style={{ opacity: ahead ? 1 : 0.72 }}
      >
        {formatPoints(points)}
      </p>
    </div>
  );
}
