"use client";

import PendingLink from "@/components/PendingLink";

// Un chiffre à retenir, sous l'affiche : libellé, gros chiffre, précision.
// Touchable en entier.
type Props = {
  label: string;
  value: string;
  sub: string;
};

export default function Fact({
  href,
  onPress,
  ...text
}: Props & ({ href: string; onPress?: undefined } | { onPress: () => void; href?: undefined })) {
  const className = "block min-h-11 min-w-0 text-left";
  if (onPress) {
    return (
      <button type="button" onClick={onPress} className={className}>
        <Content {...text} />
      </button>
    );
  }
  return (
    <PendingLink href={href} className={className}>
      <Content {...text} />
    </PendingLink>
  );
}

function Content({ label, value, sub }: Props) {
  return (
    <>
      <span className="block truncate text-sm leading-[18px] text-mute">{label}</span>
      <span
        className={`font-poster block whitespace-nowrap leading-[34px] ${value.length > 5 ? "text-[21px]" : "text-[27px]"}`}
      >
        {value}
      </span>
      <span className="block text-sm leading-[18px] text-mute">{sub}</span>
    </>
  );
}
