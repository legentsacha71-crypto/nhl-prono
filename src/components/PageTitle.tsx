// Titre de page compact sous la barre du haut, dans le style de l'appli
// (italique, mot en bleu). Remplace les grandes cartes d'en-tête : le
// contenu de la page remonte à l'écran.
export default function PageTitle({ lead, accent }: { lead: string; accent: string }) {
  return (
    <h1 className="px-1 text-2xl font-black italic tracking-tight text-neutral-50">
      {lead} <span className="text-sky-400">{accent}</span>
    </h1>
  );
}
