import type { ReactNode } from "react";
import BackLink from "@/components/BackLink";
import TopBar from "@/components/TopBar";

// Cadre de toutes les pages de l'appli : barre du haut, puis le contenu calé
// juste dessous, quelle que soit la hauteur de l'encoche, et assez de marge
// en bas pour passer au-dessus de la barre des onglets.
export default function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <>
      <TopBar />
      <main
        className={`mx-auto min-h-dvh w-full max-w-md pb-[calc(var(--bar-bottom)+40px)] pt-[var(--bar-top)] ${className}`}
      >
        {children}
      </main>
    </>
  );
}

// Titre d'une page, avec une flèche de retour à gauche et une précision à
// droite.
export function ScreenTitle({
  children,
  back,
  aside,
}: {
  children: ReactNode;
  back?: { href: string; label: string };
  aside?: ReactNode;
}) {
  return (
    <div className={`flex min-h-14 items-center pr-4 ${back ? "gap-1 pl-0.5" : "gap-3 pl-4"}`}>
      {back && <BackLink {...back} />}
      <h1 className="font-poster min-w-0 text-2xl leading-7">{children}</h1>
      {aside && <span className="nudge ml-auto flex-none text-base text-mute">{aside}</span>}
    </div>
  );
}

// Intertitre dans une page.
export function SectionTitle({ children, className = "mb-3 mt-9" }: { children: ReactNode; className?: string }) {
  return <h2 className={`font-poster mx-4 text-[21px] leading-[26px] ${className}`}>{children}</h2>;
}
