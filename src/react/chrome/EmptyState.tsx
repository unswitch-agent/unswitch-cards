import type { ReactNode } from "react";
import { useCardHost } from "../host/context.js";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actionLabel?: string;
  actionTarget?: string;
  onAction?: () => void;
  frameless?: boolean;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  actionTarget,
  onAction,
  frameless = false,
  className,
}: EmptyStateProps) {
  const { onIntent } = useCardHost();

  const handleClick = () => {
    onAction?.();
    if (actionTarget) onIntent?.({ kind: "navigate", target: actionTarget });
  };

  const rootClass = [frameless ? "uc-card-flat" : "uc-card", "uc-focus-in", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={rootClass}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        justifyContent: "center",
        gap: 10,
        padding: frameless ? "24px 12px" : "28px 20px",
      }}
    >
      {icon && <div className="uc-tone-accent">{icon}</div>}
      <div>
        <h3 className="uc-title">{title}</h3>
        {description && (
          <p className="uc-subtitle" style={{ maxWidth: "30ch", marginInline: "auto" }}>
            {description}
          </p>
        )}
      </div>
      {actionLabel && (
        <button type="button" className="uc-btn uc-btn-primary" style={{ marginTop: 4 }} onClick={handleClick}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
