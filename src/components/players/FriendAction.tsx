"use client";

import { useState, useTransition } from "react";
import BottomSheet from "@/components/BottomSheet";
import { removeFriend, respondToFriendRequest, sendFriendRequest } from "@/app/profil/actions";
import type { Friendship } from "@/lib/friends";
import { hapticSuccess } from "@/lib/native";

const OFFLINE = { error: "Pas de réseau, réessaie." };

// Une action sur un ami : bouton en attente, puis l'erreur s'il y en a une.
export function useFriendAction() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<{ error?: string }>, onDone?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action().catch(() => OFFLINE);
      if (result.error) {
        setError(result.error);
        return;
      }
      void hapticSuccess();
      onDone?.();
    });
  }
  return { run, pending, error };
}

// Sur la page d'un joueur : l'ajouter, ou répondre à sa demande.
export default function FriendAction({
  playerId,
  name,
  friendship,
}: {
  playerId: string;
  name: string;
  friendship: Friendship | null;
}) {
  const { run, pending, error } = useFriendAction();
  const [sent, setSent] = useState(false);
  const relation = friendship?.relation ?? (sent ? "sent" : null);
  if (relation === "friend") return null;

  return (
    <div className="px-4 pt-6">
      {relation === "sent" ? (
        <p role="status" className="well grid h-[52px] place-items-center rounded-2xl text-[17px] font-semibold text-soft">
          Demande envoyée
        </p>
      ) : relation === "received" && friendship ? (
        <>
          <p className="mb-3 text-center text-[17px] leading-[22px]">
            <span className="font-semibold">{name}</span> te demande en ami.
          </p>
          <AnswerButtons friendshipId={friendship.id} run={run} pending={pending} />
        </>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => sendFriendRequest(playerId), () => setSent(true))}
          className="btn-main tap disabled:opacity-60"
        >
          Ajouter en ami
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 text-center text-base text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function AnswerButtons({
  friendshipId,
  run,
  pending,
}: {
  friendshipId: string;
  run: ReturnType<typeof useFriendAction>["run"];
  pending: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => respondToFriendRequest(friendshipId, true))}
        className="btn-main tap !min-h-[52px] !text-base disabled:opacity-60"
      >
        Accepter
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => respondToFriendRequest(friendshipId, false))}
        className="btn-soft tap disabled:opacity-60"
      >
        Refuser
      </button>
    </div>
  );
}

// Tout en bas de la page d'un ami, et jamais sans confirmation.
export function RemoveFriend({ friendshipId, name }: { friendshipId: string; name: string }) {
  const [asking, setAsking] = useState(false);
  const { run, pending, error } = useFriendAction();
  return (
    <>
      <button type="button" onClick={() => setAsking(true)} className="mx-2 mt-3 block h-11 px-2 text-[15px] text-mute">
        Retirer de mes amis
      </button>
      {asking && (
        <BottomSheet title={`Retirer ${name}\u00a0?`} onClose={() => setAsking(false)}>
          <p className="mb-5 text-[17px] leading-[23px] text-soft">
            Vous ne serez plus dans le classement l’un de l’autre. Vos points ne changent pas.
          </p>
          {error && (
            <p role="alert" className="mb-3 text-base text-alert">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => removeFriend(friendshipId), () => setAsking(false))}
            className="btn-soft tap w-full !text-alert disabled:opacity-60"
          >
            Retirer de mes amis
          </button>
        </BottomSheet>
      )}
    </>
  );
}
