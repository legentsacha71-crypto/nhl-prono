import { type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // manifest.webmanifest et sw.js sont récupérés par le navigateur sans
    // cookie de session : ils ne doivent pas être redirigés vers /login.
    // api/game-days, api/live et api/team-form servent des données publiques
    // (jours de match, scores en direct, forme) mises en cache par le CDN :
    // la session ne doit ni y être lue ni rafraîchie (pas de Set-Cookie).
    // .well-known : fichiers de liens universels (iOS) / App Links (Android),
    // lus par Apple et Google sans session.
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|sw\\.js|\\.well-known|api/game-days|api/live|api/team-form|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
