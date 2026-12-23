"use client";

import MatchRow, { RowPick, RowScore, RowTodo } from "./MatchRow";
import { shortStatus, type MatchItem, type MatchView } from "@/lib/matchView";

// Ligne d'un match du jour dans la liste de Matchs.
export default function GameRow({
  item,
  view,
  failed,
  onOpen,
}: {
  item: MatchItem;
  view: MatchView;
  // Prono pas enregistré (réseau).
  failed: boolean;
  onOpen: () => void;
}) {
  const { game, league } = item;
  const { phase, pick, table, stakes, score } = view;
  const started = phase === "live" || phase === "finished";
  const todo = phase === "open" && !pick;
  const named = `${view.homeName} contre ${view.awayName}`;

  let homeNote: string | undefined;
  let awayNote: string | undefined;
  if (started || phase === "closed") {
    homeNote = shortStatus(view);
    awayNote = pick ? `prono ${pick[0]}-${pick[1]}` : "pas de prono";
  } else if (todo && table) {
    homeNote = `${table.points.home} pts`;
    awayNote = `${table.points.away} pts`;
  }

  const label = [
    named,
    started && score ? `${score[0]} à ${score[1]}` : null,
    started ? view.status : null,
    pick ? `ton prono ${pick[0]} à ${pick[1]}` : phase === "open" ? "prono à faire" : null,
    view.gain !== null ? `${view.gain} points` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <MatchRow
      league={league}
      home={{ abbrev: game.homeTeam.abbrev, name: view.homeName }}
      away={{ abbrev: game.awayTeam.abbrev, name: view.awayName }}
      outcome={view.outcome}
      homeNote={homeNote}
      awayNote={awayNote}
      live={phase === "live"}
      label={label}
      onOpen={onOpen}
    >
      {started ? (
        <RowScore
          score={score}
          gain={view.gain}
          exact={view.exact}
          note={pick && phase === "finished" ? "points bientôt" : undefined}
        />
      ) : phase === "provisional" ? (
        <span className="text-center text-sm leading-[17px] text-mute">
          date à
          <br />
          confirmer
        </span>
      ) : pick ? (
        <RowPick
          pick={pick}
          points={stakes?.basePoints ?? null}
          bonus={stakes?.bonus ?? null}
          boosted={view.boosted}
          failed={failed}
        />
      ) : todo ? (
        <RowTodo drawPoints={table?.points.draw ?? null} />
      ) : (
        <span className="text-sm leading-[17px] text-mute">Bloqué</span>
      )}
    </MatchRow>
  );
}
