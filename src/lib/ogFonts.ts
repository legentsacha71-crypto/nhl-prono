// Polices des images de partage (next/og ne lit que TTF / OTF / WOFF) :
// chargées depuis Google Fonts au premier besoin, gardées un jour en cache.
// Sans navigateur, Google renvoie des fichiers TrueType.
async function googleFont(family: string, weight: number): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}`,
      { next: { revalidate: 86400 } },
    ).then((res) => res.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await fetch(url, { next: { revalidate: 86400 } }).then((res) => res.arrayBuffer());
  } catch {
    return null;
  }
}

export async function shareFonts() {
  const [bebas, geist, geistBold] = await Promise.all([
    googleFont("Bebas Neue", 400),
    googleFont("Geist", 500),
    googleFont("Geist", 800),
  ]);
  return [
    ...(bebas ? [{ name: "Bebas", data: bebas, weight: 400 as const, style: "normal" as const }] : []),
    ...(geist ? [{ name: "Geist", data: geist, weight: 500 as const, style: "normal" as const }] : []),
    ...(geistBold ? [{ name: "Geist", data: geistBold, weight: 800 as const, style: "normal" as const }] : []),
  ];
}
