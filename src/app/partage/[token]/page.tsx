import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import { readShare } from "@/lib/shareToken";

// Page d'un partage de pronos, ouverte par ceux qui reçoivent le lien :
// l'image des pronos, puis de quoi rejoindre le jeu. Publique (pas de
// compte nécessaire), comme son image d'aperçu (opengraph-image.tsx).

const APP_STORE = "https://apps.apple.com/app/id6791933996";
const PLAY_STORE = "https://play.google.com/store/apps/details?id=com.lanuithockey.app";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const share = readShare(token);
  if (!share) return { title: "La Nuit Hockey" };
  const title = share.k === "prono" ? `Le prono de ${share.n}` : `Les pronos de ${share.n}`;
  const description = share.r
    .slice(0, 4)
    .map((r) => `${r.h} ${r.hs}-${r.as} ${r.a}`)
    .join(" · ");
  return {
    title: `${title} · La Nuit Hockey`,
    description: `${description} — Viens pronostiquer avec tes potes sur La Nuit Hockey.`,
    openGraph: { title, description, siteName: "La Nuit Hockey", type: "website" },
  };
}

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = readShare(token);
  if (!share) notFound();

  return (
    <div className="flex min-h-screen flex-col items-center gap-6 p-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-10">
      <Logo size="lg" className="justify-center" />
      {/* eslint-disable-next-line @next/next/no-img-element -- image générée par opengraph-image.tsx */}
      <img
        src={`/partage/${token}/opengraph-image`}
        alt={share.k === "prono" ? `Le prono de ${share.n}` : `Les pronos de ${share.n}`}
        width={1200}
        height={630}
        className="w-full max-w-md rounded-2xl border border-neutral-800 shadow-xl shadow-black/40"
      />
      <div className="w-full max-w-md space-y-3 text-center">
        <p className="text-lg font-bold text-neutral-50">
          {share.n} t&apos;attend sur La Nuit Hockey 🏒
        </p>
        <p className="text-sm text-neutral-400">
          Pronostique les matchs NHL et de Ligue Magnus, gagne des points et grimpe au classement avec tes potes.
          Gratuit, sans argent en jeu.
        </p>
        <Link
          href="/signup"
          className="block w-full rounded-xl bg-sky-500 py-3.5 text-sm font-semibold text-neutral-950 transition-transform active:scale-[0.98]"
        >
          Je joue aussi
        </Link>
        <div className="flex gap-2">
          <a href={APP_STORE} className="flex-1 rounded-xl border border-neutral-700 py-3 text-sm font-semibold text-neutral-100">
            App Store
          </a>
          <a href={PLAY_STORE} className="flex-1 rounded-xl border border-neutral-700 py-3 text-sm font-semibold text-neutral-100">
            Google Play
          </a>
        </div>
      </div>
    </div>
  );
}
