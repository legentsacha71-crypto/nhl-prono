"use client";

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import PendingLink from "@/components/PendingLink";
import { useFriendAction } from "@/components/players/FriendAction";
import Puck from "@/components/relief/Puck";
import { respondToFriendRequest, sendFriendRequest } from "@/app/profil/actions";
import type { Friendship } from "@/lib/friends";

type Player = { id: string; username: string; avatarUrl: string | null; favorite: string | null };

// Chercher un joueur par pseudo (dès 2 lettres) et l'ajouter. `links` : mes
// liens déjà existants, pour ne pas proposer d'ajouter un ami.
export default function Finder({ links }: { links: Record<string, Friendship> }) {
  const [query, setQuery] = useState("");
  // Résultats, et ce qui était cherché : on n'annonce « aucun joueur » que
  // pour la recherche en cours.
  const [found, setFound] = useState<{ q: string; players: Player[] } | null>(null);
  const q = query.trim();

  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/players?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { players: Player[] };
        setFound({ q, players: data.players });
      } catch {
        // Recherche annulée (nouvelle lettre) ou réseau : on garde l'affichage.
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  const results = q.length >= 2 ? found : null;

  return (
    <div className="mb-2">
      <div className="relative mx-3">
        <Search size={20} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-[15px] text-mute" />
        <input
          id="chercher-un-ami"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Pseudo de ton ami"
          aria-label="Pseudo de ton ami"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className="field !px-[42px] [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="Effacer"
            onClick={() => setQuery("")}
            className="absolute right-0 top-[3px] grid h-11 w-11 place-items-center text-mute"
          >
            <X size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
      </div>

      <div aria-live="polite">
        {results && (
          <ul aria-label="Joueurs trouvés" className="well mx-3 mt-2.5 rounded-[18px] py-1">
            {results.players.map((player) => (
              <Result key={player.id} player={player} link={links[player.id]} />
            ))}
            {results.players.length === 0 && results.q === q && (
              <li className="px-4 py-3.5 text-base text-mute">Aucun joueur avec ce pseudo.</li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

function Result({ player, link }: { player: Player; link: Friendship | undefined }) {
  const { run, pending, error } = useFriendAction();
  const [sent, setSent] = useState(false);
  const relation = link?.relation ?? (sent ? "sent" : null);
  const button =
    "btn-soft tap !min-h-11 !rounded-[14px] !px-4 !text-sm disabled:opacity-60";
  return (
    <li className="py-1 pl-[13px] pr-2">
      <div className="flex min-h-[46px] items-center gap-[11px]">
        <PendingLink href={`/profil/${player.id}`} prefetch={false} className="flex min-h-11 min-w-0 flex-1 items-center gap-[11px]">
          <Puck name={player.username} avatarUrl={player.avatarUrl} favorite={player.favorite} size={36} />
          <span className="min-w-0 truncate text-[17px] font-semibold leading-[21px]">{player.username}</span>
        </PendingLink>
        {relation === "friend" || relation === "sent" ? (
          <span role="status" className="flex-none pr-1.5 text-[15px] text-mute">
            {relation === "friend" ? "Dans tes amis" : "Demande envoyée"}
          </span>
        ) : relation === "received" && link ? (
          <button
            type="button"
            disabled={pending}
            aria-label={`Accepter ${player.username}`}
            onClick={() => run(() => respondToFriendRequest(link.id, true))}
            className={button}
          >
            Accepter
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            aria-label={`Ajouter ${player.username}`}
            onClick={() => run(() => sendFriendRequest(player.id), () => setSent(true))}
            className={button}
          >
            Ajouter
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="pb-1.5 text-[15px] leading-5 text-alert">
          {error}
        </p>
      )}
    </li>
  );
}
