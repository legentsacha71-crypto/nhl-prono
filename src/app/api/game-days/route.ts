import { NextResponse } from "next/server";
import { getSeasonSchedule as getNhlSeasonSchedule } from "@/lib/nhl";
import { getSeasonSchedule as getMagnusSeasonSchedule } from "@/lib/magnus";
import { matchDayKey } from "@/lib/gameDates";

// Jours de match de la saison (NHL et Ligue Magnus), pour griser les jours
// sans match dans le bandeau des jours de la page Matchs. Données publiques
// (route exclue du proxy de session) : gardées 10 min par le CDN de Vercel.
function days(games: { startTimeUTC: string }[]): string[] {
  return [...new Set(games.map((g) => matchDayKey(g.startTimeUTC)))].sort();
}

export async function GET() {
  const [nhl, magnus] = await Promise.all([
    getNhlSeasonSchedule().catch(() => []),
    getMagnusSeasonSchedule().catch(() => []),
  ]);
  return NextResponse.json(
    { nhl: days(nhl), magnus: days(magnus) },
    { headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" } },
  );
}
