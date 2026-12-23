// « Faire mon premier prono » (écran de bienvenue) : l'accueil lance les
// pronos dès qu'il s'affiche. Gardé en mémoire et non dans l'adresse, pour
// qu'un retour ou un rafraîchissement ne les relance pas.
let wanted = false;

export function wantPicks() {
  wanted = true;
}

export function takeWantedPicks(): boolean {
  const start = wanted;
  wanted = false;
  return start;
}
