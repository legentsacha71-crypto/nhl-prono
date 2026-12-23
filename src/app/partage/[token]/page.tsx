import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AuthFrame from "@/components/auth/AuthFrame";
import Legal from "@/components/Legal";
import { STORE_URL } from "@/lib/appUpdate";
import { fitText } from "@/lib/fitText";
import { ofPlayer } from "@/lib/matchView";
import { readShare, type SharePayload } from "@/lib/shareToken";

// Page d'un partage de pronos, ouverte par ceux qui reçoivent le lien :
// l'image des pronos, puis de quoi rejoindre le jeu. Publique (pas de
// compte nécessaire), comme son image d'aperçu (opengraph-image.tsx).

const titleOf = (share: SharePayload) => `${share.r.length === 1 ? "Le prono" : "Les pronos"} ${ofPlayer(share.n)}`;

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const share = readShare(token);
  if (!share) return { title: "La Nuit Hockey" };
  const title = titleOf(share);
  const description = share.r
    .slice(0, 4)
    .map((r) => `${r.h} ${r.hs}-${r.as} ${r.a}`)
    .join(" · ");
  return {
    title: `${title} · La Nuit Hockey`,
    description: `${description}. Et toi, tu dis quoi ?`,
    openGraph: { title, description, siteName: "La Nuit Hockey", type: "website" },
  };
}

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = readShare(token);
  if (!share) notFound();

  return (
    <AuthFrame
      stage={
        // eslint-disable-next-line @next/next/no-img-element -- image générée par opengraph-image.tsx
        <img
          src={`/partage/${token}/opengraph-image`}
          alt={titleOf(share)}
          width={1200}
          height={630}
          className="relative h-auto w-full rounded-[20px] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_24px_50px_rgba(0,0,0,0.6)]"
        />
      }
    >
      <h1 className="font-poster text-center text-[25px] leading-[31px]">
        Fais mieux que
        <span className="block whitespace-nowrap" style={fitText(share.n, 320, 25)}>
          {share.n}
        </span>
      </h1>
      <p className="mb-6 mt-2 text-balance text-center text-[17px] leading-[23px] text-soft">
        Trouve le score des matchs NHL et Ligue Magnus, et grimpe au classement avec tes potes.
      </p>
      <Link href="/signup" className="btn-main tap">
        Je joue aussi
      </Link>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <a href={STORE_URL.ios} className="btn-soft tap !px-2">
          App Store
        </a>
        <a href={STORE_URL.android} className="btn-soft tap !px-2">
          Google Play
        </a>
      </div>
      <Legal className="mt-6 text-center" />
    </AuthFrame>
  );
}
