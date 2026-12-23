import type { ReactNode } from "react";
import { Bell } from "lucide-react";
import MatchRow, { RowScore } from "@/components/match/MatchRow";
import PendingLink from "@/components/PendingLink";
import { PlayedPickRow } from "@/components/players/PlayedPicks";
import Puck from "@/components/relief/Puck";
import { formatPoints } from "@/lib/formatPoints";
import type { League } from "@/lib/matchDayTypes";
import { relativeTime, type ActivityItem } from "@/lib/notificationFeed";
import { outcomeOf } from "@/lib/odds";
import type { PlayedPick } from "@/lib/playedPicks";
import { teamShortName } from "@/lib/teamNames";

// Les blocs de la page Notifications.

// Pas encore vu.
function NewDot({ className }: { className: string }) {
  return (
    <span
      role="img"
      aria-label="Nouveau"
      className={`block h-2.5 w-2.5 flex-none rounded-full bg-accent shadow-[0_0_8px_oklch(68.5%_0.169_237.3)] ${className}`}
    />
  );
}

export type OngoingPick = {
  gameId: number;
  league: League;
  home: string;
  away: string;
  pick: readonly [number, number];
  // null : pas encore connu.
  score: readonly [number, number] | null;
  // Match fini, points pas encore comptés.
  finished: boolean;
};

export function Ongoing({ picks }: { picks: OngoingPick[] }) {
  return (
    <ul className="space-y-2.5 px-3">
      {picks.map((p) => {
        const names = [teamShortName(p.league, p.home), teamShortName(p.league, p.away)];
        const state = p.finished ? "terminé" : "en direct";
        return (
          <li key={p.gameId}>
            <PendingLink
              href="/matches"
              prefetch={false}
              aria-label={`${names[0]} contre ${names[1]}${p.score ? `, ${p.score[0]} à ${p.score[1]}` : ""}, ${state}, prono ${p.pick[0]} à ${p.pick[1]}`}
              className="tap block"
            >
              <MatchRow
                league={p.league}
                home={{ abbrev: p.home, name: names[0] }}
                away={{ abbrev: p.away, name: names[1] }}
                outcome={p.score && outcomeOf(p.score[0], p.score[1])}
                homeNote={state}
                awayNote={`prono ${p.pick[0]}-${p.pick[1]}`}
                live={!p.finished}
              >
                <RowScore score={p.score} gain={null} note={p.finished ? "points à venir" : undefined} />
              </MatchRow>
            </PendingLink>
          </li>
        );
      })}
    </ul>
  );
}

export type Evening = {
  day: string;
  title: string;
  points: number;
  good: number;
  graded: number;
  picks: (PlayedPick & { isNew: boolean })[];
};

export function EveningResults({ evening, now }: { evening: Evening; now: Date }) {
  const { title, points, good, graded, picks } = evening;
  return (
    <section>
      <div className="mx-4 mb-2.5 mt-6 flex items-baseline gap-3">
        <h3 className="font-title text-lg leading-6">{title}</h3>
        <span className="text-[15px] leading-5 text-mute">
          {good} sur {graded}
        </span>
        <span className="font-title ml-auto text-lg leading-6">{points > 0 ? `+${formatPoints(points)} pts` : "0 pt"}</span>
      </div>
      <ul className="space-y-2.5 px-3">
        {picks.map((pick) => (
          <li key={pick.gameId} className="relative">
            <PlayedPickRow pick={pick} now={now} />
            {pick.isNew && <NewDot className="absolute -right-0.5 -top-0.5 ring-2 ring-night" />}
          </li>
        ))}
      </ul>
    </section>
  );
}

export type ActivityEntry = ActivityItem & {
  player: { id: string; avatarUrl: string | null; favorite: string | null } | null;
};

export function ActivityList({ items, now }: { items: ActivityEntry[]; now: Date }) {
  return (
    <ul className="px-4">
      {items.map((item, i) => {
        const content: ReactNode = (
          <>
            {item.name ? (
              <Puck
                name={item.name}
                avatarUrl={item.player?.avatarUrl}
                favorite={item.player?.favorite}
                size={42}
              />
            ) : (
              <span className="relief grid h-[42px] w-[42px] flex-none place-items-center rounded-full bg-[#23262d]">
                <Bell size={19} strokeWidth={2.2} aria-hidden="true" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              {item.name && (
                <span className="block truncate text-[17px] font-semibold leading-[21px]">{item.name}</span>
              )}
              <span className={`line-clamp-tight text-base leading-5 ${item.name ? "text-soft" : ""}`}>{item.text}</span>
              <span className="block text-sm leading-[19px] text-mute">{relativeTime(item.createdAt, now)}</span>
            </span>
            {item.unread && <NewDot className="" />}
          </>
        );
        const className = "flex min-h-[72px] items-center gap-3 py-2.5";
        return (
          <li key={item.id} className={i > 0 ? "border-t border-line" : ""}>
            {item.player ? (
              <PendingLink href={`/profil/${item.player.id}`} prefetch={false} className={className}>
                {content}
              </PendingLink>
            ) : (
              <div className={className}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
