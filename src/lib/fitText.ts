import type { CSSProperties } from "react";

// Un pseudo ou un nom de ligue en grandes lettres (font-poster), entier sur
// une ligne de `width` pixels : d'abord plus petit, de `max` à `min`, puis en
// lettres plus étroites. Les largeurs sont celles d'Archivo élargi (125 %),
// arrondies vers le haut ; à 75 %, il prend un tiers de place en moins.
const NARROW = 75;
const WIDE = 125;
const NARROW_RATIO = 0.65;
const SMALLEST = 14;

export function fitText(text: string, width: number, max: number, min = 16): CSSProperties {
  let units = 0;
  for (const c of text) {
    units += /[ \u00a0ijlI.,'’:!|-]/.test(c) ? 0.38 : /[mwMW@]/.test(c) ? 1.18 : /[A-ZÀ-Ý]/.test(c) ? 0.95 : 0.78;
  }
  const half = (size: number) => Math.floor(size * 2) / 2;
  const wide = half(width / units);
  if (wide >= min) return { fontSize: Math.min(max, wide) };
  const ratio = width / (units * min);
  if (ratio >= NARROW_RATIO) {
    const stretch = NARROW + ((ratio - NARROW_RATIO) / (1 - NARROW_RATIO)) * (WIDE - NARROW);
    return { fontSize: min, fontStretch: `${Math.floor(stretch)}%` };
  }
  return { fontSize: Math.max(SMALLEST, half(width / (units * NARROW_RATIO))), fontStretch: `${NARROW}%` };
}
