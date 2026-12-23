import type { NextConfig } from "next";

// Photos de profil (bucket Supabase "avatars") : redimensionnées par
// l'optimiseur d'images à la taille affichée (pastilles de 32 à 96 px) au
// lieu d'être téléchargées en taille réelle, jusqu'à plusieurs Mo chacune.
// Le ?t= ajouté à chaque nouvelle photo (voir uploadAvatar) change l'URL,
// d'où un cache long sans risque d'afficher une ancienne photo.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : null;

const nextConfig: NextConfig = {
  // Fichier des liens universels iOS : sans extension, il doit quand même
  // être servi en JSON pour qu'Apple le lise.
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      // Lettres et chiffres en relief : gardés un an par le téléphone. Une
      // image modifiée doit donc changer de nom.
      {
        source: "/3d/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  // L'image d'un partage de pronos lit les logos et chiffres en relief sur le
  // disque : ils doivent partir avec elle chez l'hébergeur.
  outputFileTracingIncludes: {
    "/partage/**": ["./public/3d/*.webp"],
  },
  images: {
    remotePatterns: supabaseHost
      ? [
          {
            protocol: "https",
            hostname: supabaseHost,
            pathname: "/storage/v1/object/public/avatars/**",
          },
        ]
      : [],
    minimumCacheTTL: 2678400,
  },
  experimental: {
    serverActions: {
      // Next.js limite les requêtes de Server Actions à 1 Mo par défaut.
      // Les photos de profil sont acceptées jusqu'à 3 Mo côté app
      // (voir MAX_AVATAR_SIZE dans src/app/profil/actions.ts) : sans cette
      // limite relevée, un upload de 1 à 3 Mo est silencieusement rejeté
      // par Next.js avant même d'atteindre notre code (aucune erreur
      // visible pour l'utilisateur).
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
