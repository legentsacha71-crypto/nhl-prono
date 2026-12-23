// Pages sans barre du bas ni annonce de points : connexion, inscription, les
// deux pages publiques fournies à Apple/Google (accessibles sans compte) et
// les pages de partage de pronos.
const PUBLIC_PREFIXES = ["/login", "/signup", "/confidentialite", "/assistance", "/partage"];

export function isPublicPath(pathname: string) {
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}
