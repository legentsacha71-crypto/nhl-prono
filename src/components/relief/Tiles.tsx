// Un prono se lit toujours sur deux touches, un vrai score toujours en gros
// chiffres : on ne confond jamais ce qu'on a parié et ce qui s'est passé.
function Tile({ value, width, height, font }: { value: number; width: number; height: number; font: number }) {
  return (
    <span
      className="font-poster grid place-items-center text-ink"
      style={{
        width,
        height,
        fontSize: font,
        lineHeight: 1,
        borderRadius: Math.round(width * 0.29),
        background: "linear-gradient(180deg, #343842, #17191e)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.24), 0 2px 0 #020304, 0 5px 10px rgba(0,0,0,0.4)",
      }}
    >
      {value}
    </span>
  );
}

const SIZES = {
  sm: { width: 30, height: 32, font: 18 },
  md: { width: 34, height: 36, font: 20 },
  lg: { width: 36, height: 38, font: 22 },
  xl: { width: 52, height: 56, font: 31 },
};

export default function PickTiles({
  home,
  away,
  size = "lg",
}: {
  home: number;
  away: number;
  size?: keyof typeof SIZES;
}) {
  const s = SIZES[size];
  return (
    <span className="flex gap-1">
      <Tile value={home} {...s} />
      <Tile value={away} {...s} />
    </span>
  );
}
