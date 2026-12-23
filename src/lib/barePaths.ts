// Pages sans barre du bas ni annonce de points : connexion, inscription, choix
// du pseudo, écran de bienvenue, les deux pages publiques fournies à
// Apple/Google (accessibles sans compte) et les pages de partage de pronos.
const BARE_PREFIXES = [
  "/login",
  "/signup",
  "/choisir-pseudo",
  "/bienvenue",
  "/confidentialite",
  "/assistance",
  "/partage",
];

export function isBarePath(pathname: string) {
  return BARE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}
