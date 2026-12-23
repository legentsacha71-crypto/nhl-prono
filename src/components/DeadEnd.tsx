import type { ReactNode } from "react";
import Logo from "@/components/Logo";

// Écran sans issue : page introuvable, ou page qui a planté. La barre du haut,
// calculée côté serveur, ne peut pas être affichée ici : juste le logo, à la
// même hauteur.
export default function DeadEnd({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md pt-[env(safe-area-inset-top)]">
      <div className="flex h-[52px] items-center border-b border-line px-4">
        <Logo size="sm" />
      </div>
      <div className="px-6 pt-10 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- voir Crest.tsx */}
        <img src="/3d/palet.webp" alt="" width={150} height={150} className="reflect mx-auto h-[150px] w-[150px]" />
        <h1 className="font-poster mt-4 text-[25px] leading-[31px]">{title}</h1>
        <p className="mx-auto mb-6 mt-2 max-w-xs text-balance text-[17px] leading-[23px] text-soft">{text}</p>
        {children}
      </div>
    </main>
  );
}
