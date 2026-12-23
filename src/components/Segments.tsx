"use client";

import { hapticTap } from "@/lib/native";

// Le seul style de sélecteur de l'appli : une touche en relief qui glisse
// d'un choix à l'autre.
export default function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
}: {
  label: string;
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const index = options.findIndex((o) => o.key === value);
  return (
    <div
      role="group"
      aria-label={label}
      className={`well relative grid rounded-[15px] p-[3px] ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-[3px] left-[3px] rounded-xl transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{
          width: `calc((100% - 6px) / ${options.length})`,
          background: "linear-gradient(180deg, #363a43, #23262d)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.22), 0 2px 6px rgba(0,0,0,0.6)",
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={value === option.key}
          onClick={() => {
            if (value === option.key) return;
            void hapticTap();
            onChange(option.key);
          }}
          className={`relative h-11 text-base font-semibold transition-colors ${
            value === option.key ? "text-white" : "text-mute"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
