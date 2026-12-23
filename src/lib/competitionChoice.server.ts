import { cookies } from "next/headers";
import { CHOICE_COOKIE, parseChoice, type CompetitionChoice } from "./competitionChoice";

export async function readChoice(): Promise<CompetitionChoice> {
  return parseChoice((await cookies()).get(CHOICE_COOKIE)?.value);
}
