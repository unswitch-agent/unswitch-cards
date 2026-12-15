export interface CardSkeletonProps {
  variant?: "summary" | "list" | "compact";
  frameless?: boolean;
  className?: string;
}

export function CardSkeleton({
  variant = "summary",
  frameless = false,
  className,
}: CardSkeletonProps) {
  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-stack-md", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rootClass} role="status" aria-label="Loading">
      <div className="uc-skeleton" style={{ height: 14, width: "38%" }} />
      {variant === "summary" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
          <div className="uc-skeleton" style={{ height: 42 }} />
          <div className="uc-skeleton" style={{ height: 42 }} />
          <div className="uc-skeleton" style={{ height: 42 }} />
        </div>
      )}
      <div className="uc-stack-sm">
        <div className="uc-skeleton" style={{ height: 10, width: "100%" }} />
        {variant !== "compact" && <div className="uc-skeleton" style={{ height: 10, width: "76%" }} />}
      </div>
    </div>
  );
}
