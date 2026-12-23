// Mention obligatoire (Apple, Google) : jeu gratuit et non-affiliation.
export default function Legal({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm leading-[1.45] text-mute ${className}`}>
      Jeu gratuit, sans argent en jeu. La Nuit Hockey est une appli indépendante, non affiliée à la NHL ni à la FFHG
      (Ligue Magnus), et non approuvée par elles.
    </p>
  );
}
