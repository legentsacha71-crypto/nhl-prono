"use client";

import { useSyncExternalStore } from "react";
import { getSeenSnapshot, isUnread, subscribeSeen } from "@/lib/chatSeen";

// Pastille bleue quand le chat d'une ligue a un message pas encore vu sur
// cet appareil (voir chatSeen.ts). `text` : avec « Nouveaux messages » écrit
// à côté.
export default function UnreadDot({
  leagueId,
  lastAt,
  text = false,
  className = "",
}: {
  leagueId: string;
  lastAt: string | null;
  text?: boolean;
  className?: string;
}) {
  const snapshot = useSyncExternalStore(subscribeSeen, getSeenSnapshot, () => null);
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!hydrated || !isUnread(snapshot, leagueId, lastAt)) return null;
  const dot = (
    <span
      aria-hidden="true"
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)] ${text ? "" : className}`}
    />
  );
  return text ? (
    <span className={`mt-1.5 flex items-center gap-2 text-[15px] font-semibold leading-5 text-white ${className}`}>
      {dot}
      Nouveaux messages
    </span>
  ) : (
    <>
      {dot}
      <span className="sr-only">Nouveaux messages</span>
    </>
  );
}
