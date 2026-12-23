"use client";

import { useRef, useState, type ReactNode } from "react";
import Overlay from "@/components/Overlay";
import Stories, { isPicked } from "./Stories";
import StoriesEnd from "./StoriesEnd";
import MatchSheet from "./MatchSheet";
import type { MatchRowData } from "./useMatchViews";
import type { PlayerContext } from "@/lib/player";
import { flushPicks, getPicks, getSavedCount } from "@/lib/picks";
import { usePicks } from "@/lib/usePicks";
import type { MatchItem } from "@/lib/matchView";
import { hapticTap } from "@/lib/native";

type Play = {
  items: MatchItem[];
  start: number;
  // play : on déroule ; edit : on corrige un prono ; end : le bilan ;
  // review : on corrige depuis le bilan.
  step: "play" | "edit" | "end" | "review";
};

// Ce qui s'ouvre par-dessus les listes de matchs, à l'accueil comme dans
// Matchs : les stories pour faire ses pronos, et la fiche d'un match.
export function useMatchLayer({
  rows,
  now,
  today,
  player,
  onChanged,
  onSeeMatches,
}: {
  rows: MatchRowData[];
  now: number;
  today: string;
  player: PlayerContext;
  // Pronos ou boost enregistrés : données du serveur à recharger.
  onChanged: () => void;
  // Bouton « Voir mes matchs » de l'écran de fin.
  onSeeMatches?: () => void;
}): { layer: ReactNode; open: (id: number, order?: MatchRowData[]) => void } {
  const picks = usePicks();
  const [play, setPlay] = useState<Play | null>(null);
  const [sheet, setSheet] = useState<MatchRowData | null>(null);
  const savedBefore = useRef(0);

  // Toucher un match : on parie tant que c'est possible, sinon sa fiche.
  // `order` : l'ordre dans lequel dérouler les pronos.
  function open(id: number, order: MatchRowData[] = rows) {
    const row = order.find((r) => r.item.game.id === id);
    if (!row) return;
    void hapticTap();
    if (row.view.phase !== "open") {
      setSheet(row);
      if (row.view.phase !== "provisional" && !row.item.friends && row.item.friendCount) onChanged();
      return;
    }
    const free = order.filter((r) => r.view.phase === "open");
    const picked = row.view.pick !== null;
    const items = (picked ? free : free.filter((r) => r.view.pick === null)).map((r) => r.item);
    savedBefore.current = getSavedCount();
    setPlay({ items, start: items.findIndex((i) => i.game.id === id), step: picked ? "edit" : "play" });
  }

  function close() {
    flushPicks();
    setPlay(null);
    // Laisse partir les derniers pronos avant de recharger.
    setTimeout(() => {
      if (getSavedCount() !== savedBefore.current) onChanged();
    }, 900);
  }

  const latest = (item: MatchItem) => rows.find((r) => r.item.game.id === item.game.id)?.item ?? item;
  const items = play?.items.map(latest) ?? [];
  const info = sheet && (rows.find((r) => r.item.game.id === sheet.item.game.id) ?? sheet);

  const layer = (
    <>
      {play && (
        <Overlay onClose={close}>
          {play.step === "end" ? (
            <StoriesEnd
              items={items}
              picks={picks}
              now={now}
              onClose={close}
              onReview={(start) => setPlay({ ...play, start, step: "review" })}
              onSeeMatches={() => {
                close();
                onSeeMatches?.();
              }}
            />
          ) : (
            <Stories
              key={play.step}
              items={items}
              start={play.start}
              editing={play.step !== "play"}
              today={today}
              onClose={play.step === "review" ? () => setPlay({ ...play, step: "end" }) : close}
              onDone={() => {
                if (items.some((item) => isPicked(item, getPicks()))) setPlay({ ...play, step: "end" });
                else close();
              }}
              onInfo={(item) => {
                const row = rows.find((r) => r.item.game.id === item.game.id);
                if (row) setSheet(row);
              }}
            />
          )}
        </Overlay>
      )}
      {info && (
        <MatchSheet
          item={info.item}
          view={info.view}
          today={today}
          player={player}
          onClose={() => setSheet(null)}
          onChanged={onChanged}
        />
      )}
    </>
  );
  return { layer, open };
}
