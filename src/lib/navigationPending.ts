// Page vers laquelle on navigue (null = aucune navigation en cours). Petit
// store partagé entre ceux qui le renseignent à l'appui (BottomNav,
// PendingLink) et NavigationOverlay, qui affiche le squelette et l'efface à
// l'arrivée.
let pendingHref: string | null = null;
const listeners = new Set<() => void>();

export function setPendingHref(href: string | null) {
  if (pendingHref === href) return;
  pendingHref = href;
  listeners.forEach((listener) => listener());
}

export function getPendingHref() {
  return pendingHref;
}

export function subscribePendingHref(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Nombre de pages vues depuis l'ouverture de l'appli : au-delà d'une, la
// flèche de retour peut remonter dans l'historique (voir BackLink).
let pagesSeen = 0;

export function notePage() {
  pagesSeen += 1;
}

export function cameFromInside() {
  return pagesSeen > 1;
}
