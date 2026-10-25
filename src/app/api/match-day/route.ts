import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getCurrentUser } from "@/utils/supabase/user";
import { isDayKey, matchDayKey } from "@/lib/gameDates";
import { loadMatchDay } from "@/lib/matchDay";

// Un jour de match de la page Matchs (?jour=AAAA-MM-JJ), demandé quand on
// touche un jour du bandeau : seulement les matchs du jour et les pronos du
// joueur, pas toute la page. Propre à chaque joueur : jamais mis en cache.
export async function GET(request: NextRequest) {
  const jour = request.nextUrl.searchParams.get("jour");
  if (!isDayKey(jour)) {
    return NextResponse.json({ error: "Jour invalide" }, { status: 400 });
  }
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  const data = await loadMatchDay({
    supabase,
    userId: user?.id ?? null,
    day: jour,
    today: matchDayKey(new Date().toISOString()),
  });
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
