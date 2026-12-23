"use client";

import PendingLink from "@/components/PendingLink";
import { AnswerButtons, useFriendAction } from "@/components/players/FriendAction";
import Puck from "@/components/relief/Puck";
import { playerLight, rowLight } from "@/lib/light";

// Une demande d'ami reçue, avec sa réponse : sur Mes amis et dans les
// Notifications.
export default function Request({
  friendshipId,
  player,
}: {
  friendshipId: string;
  player: { id: string; name: string; avatarUrl: string | null; favorite: string | null };
}) {
  const { run, pending, error } = useFriendAction();
  return (
    <div className="relative isolate overflow-hidden rounded-[20px] bg-[#14161c] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_2px_0_#020304]">
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-80"
        style={{ background: rowLight(playerLight(player.favorite), "home") }}
      />
      <PendingLink href={`/profil/${player.id}`} prefetch={false} className="mb-3 flex items-center gap-3">
        <Puck name={player.name} avatarUrl={player.avatarUrl} favorite={player.favorite} size={46} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold leading-[22px]">{player.name}</span>
          <span className="block text-base leading-5 text-soft">te demande en ami</span>
        </span>
      </PendingLink>
      <AnswerButtons friendshipId={friendshipId} run={run} pending={pending} />
      {error && (
        <p role="alert" className="mt-2.5 text-[15px] leading-5 text-alert">
          {error}
        </p>
      )}
    </div>
  );
}
