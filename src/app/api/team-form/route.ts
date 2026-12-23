import { NextRequest, NextResponse } from "next/server";
import { FORM_LENGTH, getMagnusTeamForm, getNhlTeamForm } from "@/lib/teamForm";

// Cinq derniers matchs des deux équipes d'un match (?ligue=nhl&equipes=MTL,BOS),
// demandés à l'ouverture de sa fiche plutôt que chargés pour toutes les
// équipes avec la page. Données publiques (route exclue du proxy de session) :
// gardées 10 min par le CDN de Vercel.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const league = params.get("ligue") === "magnus" ? "magnus" : "nhl";
  const teams = (params.get("equipes") ?? "").split(",").slice(0, 2);
  const form = await (league === "magnus" ? getMagnusTeamForm() : getNhlTeamForm()).catch(() => null);
  if (!form) return NextResponse.json({ error: "Indisponible" }, { status: 503 });
  return NextResponse.json(
    Object.fromEntries(teams.map((team) => [team, (form.get(team) ?? []).slice(-FORM_LENGTH)])),
    { headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" } },
  );
}
