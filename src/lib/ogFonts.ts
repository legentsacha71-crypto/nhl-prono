// Polices des images de partage (next/og ne lit que TTF / OTF / WOFF) :
// chargées depuis Google Fonts au premier besoin, gardées un jour en cache.
// Sans navigateur, Google renvoie des fichiers TrueType.
async function googleFont(family: string, style: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:${style}`, {
      next: { revalidate: 86400 },
    }).then((res) => res.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await fetch(url, { next: { revalidate: 86400 } }).then((res) => res.arrayBuffer());
  } catch {
    return null;
  }
}

// Les mêmes que dans l'appli : Archivo élargi, Barlow, et Geist pour le logo.
export async function shareFonts() {
  const [archivo, barlow, geist] = await Promise.all([
    googleFont("Archivo", "wdth,wght@125,900"),
    googleFont("Barlow Semi Condensed", "wght@600"),
    googleFont("Geist", "wght@900"),
  ]);
  return [
    ...(archivo ? [{ name: "Archivo", data: archivo, weight: 900 as const, style: "normal" as const }] : []),
    ...(barlow ? [{ name: "Barlow", data: barlow, weight: 600 as const, style: "normal" as const }] : []),
    ...(geist ? [{ name: "Geist", data: geist, weight: 900 as const, style: "normal" as const }] : []),
  ];
}
