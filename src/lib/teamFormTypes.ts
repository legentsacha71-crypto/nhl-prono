// Forme récente d'une équipe (pastilles sous les logos de la page Matchs) :
// types partagés par le calcul (teamForm.ts, côté serveur) et l'affichage.
export type FormResult = "W" | "L" | "D";

export type FormGame = {
  result: FormResult;
  opponent: string;
  home: boolean;
  teamScore: number; // score final, prolongation / tirs au but compris
  opponentScore: number;
  decidedIn: "REG" | "OT" | "SO";
  startTimeUTC: string;
};

export const FORM_LENGTH = 5;
