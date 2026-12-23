import MatchRow, { RowScore } from "@/components/match/MatchRow";
import PendingLink from "@/components/PendingLink";
import { playedLabel } from "@/lib/matchView";
import type { PlayedPick } from "@/lib/playedPicks";
import { outcomeOf } from "@/lib/odds";
import { teamShortName } from "@/lib/teamNames";

// Des pronos déjà joués, avec les mêmes lignes que dans Matchs. En toucher un
// ouvre son soir.

export function PlayedPickRow({ pick: p, now }: { pick: PlayedPick; now: Date }) {
  const names = [teamShortName(p.league, p.home), teamShortName(p.league, p.away)];
  const when = p.day ? playedLabel(p.league, p.day, now) : undefined;
  const label = `${names[0]} contre ${names[1]}, ${p.score[0]} à ${p.score[1]}${when ? `, ${when}` : ""}, prono ${p.pick[0]} à ${p.pick[1]}, ${p.points} points${p.exact ? ", score exact" : ""}`;
  const row = (
    <MatchRow
      league={p.league}
      home={{ abbrev: p.home, name: names[0] }}
      away={{ abbrev: p.away, name: names[1] }}
      outcome={outcomeOf(p.score[0], p.score[1])}
      homeNote={when}
      awayNote={`prono ${p.pick[0]}-${p.pick[1]}`}
      lazy
    >
      <RowScore score={p.score} gain={p.points} exact={p.exact} />
    </MatchRow>
  );
  return p.day ? (
    <PendingLink href={`/matches?jour=${p.day}`} prefetch={false} aria-label={`${label}\u00a0: voir ce soir-là`} className="tap block">
      {row}
    </PendingLink>
  ) : (
    <>
      <span className="sr-only">{label}</span>
      {row}
    </>
  );
}

export default function PlayedPicks({ picks, now }: { picks: PlayedPick[]; now: Date }) {
  return (
    <ul className="space-y-2.5 px-3">
      {picks.map((pick) => (
        <li key={pick.gameId}>
          <PlayedPickRow pick={pick} now={now} />
        </li>
      ))}
    </ul>
  );
}
