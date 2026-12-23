import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import PendingLink from "@/components/PendingLink";
import Screen, { ScreenTitle } from "@/components/Screen";
import Finder from "@/components/friends/Finder";
import Request from "@/components/friends/Request";
import LeagueStage, { freeSpot, SPOT } from "@/components/leagues/LeagueStage";
import Race from "@/components/ranking/Race";
import { readChoice } from "@/lib/competitionChoice.server";
import { loadFriendships } from "@/lib/friends";
import { loadPlayerPoints } from "@/lib/ranking";
import { getUnreadCount } from "@/lib/unreadCount";

// Mes amis (icône en haut de l'écran) : chercher et ajouter un joueur,
// répondre aux demandes reçues, et la course entre amis. On retire un ami
// depuis sa page.
export default async function FriendsPage() {
  void getUnreadCount();
  const [supabase, user, choice] = await Promise.all([createClient(), getCurrentUser(), readChoice()]);
  if (!user) redirect("/login");

  const links = await loadFriendships(supabase, user.id);
  const ids = Object.keys(links);
  // Tous ceux avec qui j'ai un lien, demandes comprises, et moi.
  const { players } = await loadPlayerPoints(supabase, { userIds: [user.id, ...ids] });
  const with_ = (relation: string) => players.filter((p) => links[p.id]?.relation === relation);
  const me = players.find((p) => p.id === user.id);
  const friends = with_("friend");
  const received = with_("received");
  const waiting = with_("sent").map((p) => p.name);

  return (
    <Screen>
      <div className="relative z-[1]">
        <ScreenTitle>Mes amis</ScreenTitle>
        <Finder links={links} />
      </div>
      {received.length > 0 && (
        <ul aria-label="Demandes reçues" className="mx-3 mb-4 mt-3 space-y-2.5">
          {received.map((p) => (
            <li key={p.id}>
              <Request friendshipId={links[p.id].id} player={p} />
            </li>
          ))}
        </ul>
      )}
      {waiting.length > 0 && (
        <p className="mx-4 mb-3 mt-2.5 text-[15px] leading-5 text-mute">Pas encore de réponse&nbsp;: {listOf(waiting)}</p>
      )}
      {friends.length > 0 && me ? (
        <Race players={[me, ...friends]} me={user.id} choice={choice} since="cette saison" />
      ) : (
        <>
          <LeagueStage me={me ?? { name: "?", avatarUrl: null, favorite: null }}>
            {([1, 2] as const).map((step) => {
              const spot = freeSpot(step);
              return (
                // Toucher une place vide ouvre la recherche.
                <label key={step} htmlFor="chercher-un-ami" className={spot.className} style={spot.style}>
                  <span className="sr-only">Chercher un ami</span>
                  <span className={SPOT}>
                    <Plus size={26} strokeWidth={2.6} aria-hidden="true" />
                  </span>
                </label>
              );
            })}
          </LeagueStage>
          <div className="px-4 pt-[22px] text-center">
            <h2 className="font-poster text-[25px] leading-[31px]">Il manque tes potes</h2>
            <p className="mx-1.5 mb-6 mt-2 text-[17px] leading-[23px] text-soft">
              Cherche leur pseudo en haut de la page. Pas encore inscrits&nbsp;? Crée une ligue et envoie-leur le lien.
            </p>
            <PendingLink href="/leagues" className="btn-soft tap">
              Créer une ligue
            </PendingLink>
          </div>
        </>
      )}
    </Screen>
  );
}

// « A », « A et B », « A, B et C ».
function listOf(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} et ${names.at(-1)}` : names[0];
}
