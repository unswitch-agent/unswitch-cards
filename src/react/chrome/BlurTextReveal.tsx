import { useCardHost } from "../host/context.js";

export interface BlurTextRevealProps {
  text: string;
  /** Per-word stagger delay in milliseconds (default 38ms). */
  staggerMs?: number;
  className?: string;
}

export function BlurTextReveal({
  text,
  staggerMs = 38,
  className,
}: BlurTextRevealProps) {
  const { surface, reducedMotion } = useCardHost();
  const disable = reducedMotion || surface === "print";
  const words = text.split(/\s+/).filter(Boolean);

  if (disable) {
    return (
      <p className={className ? `uc-sm ${className}` : "uc-sm"} style={{ margin: 0 }}>
        {text}
      </p>
    );
  }

  return (
    <p className={className ? `uc-sm ${className}` : "uc-sm"} style={{ margin: 0 }}>
      {words.map((word, idx) => (
        <span
          key={`${idx}:${word}`}
          className="uc-word"
          style={{ animationDelay: `${idx * staggerMs}ms` }}
        >
          {word}
          {idx < words.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </p>
  );
}
