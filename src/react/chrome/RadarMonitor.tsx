import { useEffect, useState, type ReactNode } from "react";
import { useCardHost } from "../host/context.js";
import { CalendarIcon, FileIcon, MailIcon, ScanCoreIcon, ShieldIcon } from "../host/icons.js";

export interface RadarQueueItem {
  id: string;
  label: string;
  status: "active" | "queued" | "done";
  badge?: string;
}

export interface RadarMonitorProps {
  title?: string;
  items: readonly RadarQueueItem[];
  icons?: readonly [ReactNode, ReactNode, ReactNode, ReactNode];
  className?: string;
}

export function RadarMonitor({
  title,
  items,
  icons,
  className,
}: RadarMonitorProps) {
  const { surface, reducedMotion } = useCardHost();
  const [litIdx, setLitIdx] = useState(0);
  const frozen = reducedMotion || surface === "print";

  useEffect(() => {
    if (frozen) return;
    const timer = window.setInterval(() => {
      setLitIdx((prev) => (prev + 1) % 4);
    }, 800);
    return () => window.clearInterval(timer);
  }, [frozen]);

  const nodes: readonly [ReactNode, ReactNode, ReactNode, ReactNode] = icons ?? [
    <MailIcon key="mail" size={12} />,
    <FileIcon key="file" size={12} />,
    <ShieldIcon key="shield" size={12} />,
    <CalendarIcon key="cal" size={12} />,
  ];

  const positions: readonly React.CSSProperties[] = [
    { top: -4, left: "50%", transform: "translateX(-50%)" },
    { right: -4, top: "50%", transform: "translateY(-50%)" },
    { bottom: -4, left: "50%", transform: "translateX(-50%)" },
    { left: -4, top: "50%", transform: "translateY(-50%)" },
  ];

  return (
    <div className={className ? `uc-radar-wrap ${className}` : "uc-radar-wrap"} role="status" aria-label={title ?? "Active scan"}>
      <div className="uc-radar" aria-hidden="true">
        <div className="uc-radar-ring" style={{ width: "100%", height: "100%" }} />
        <div className="uc-radar-ring" style={{ width: "66%", height: "66%" }} />
        <div className="uc-radar-beam" />
        <div className="uc-radar-core">
          <ScanCoreIcon size={16} />
        </div>
        {nodes.map((icon, idx) => (
          <div key={idx} className="uc-radar-node" data-lit={!frozen && litIdx === idx ? "true" : "false"} style={positions[idx]}>
            {icon}
          </div>
        ))}
      </div>

      <div style={{ flex: 1, width: "100%", minWidth: 0 }}>
        {title && (
          <div className="uc-xs" style={{ fontWeight: 600, marginBottom: 6, color: "var(--uc-ink)" }}>
            {title}
          </div>
        )}
        <div className="uc-divide-y uc-xs">
          {items.map((item) => {
            const isQueued = item.status === "queued";
            const badgeText =
              item.badge ?? (item.status === "active" ? "Active" : item.status === "done" ? "Done" : "Queued");
            const badgeColor =
              item.status === "active"
                ? "var(--uc-accent)"
                : item.status === "done"
                  ? "var(--uc-ok)"
                  : "var(--uc-ink-3)";
            return (
              <div
                key={item.id}
                className={isQueued ? "uc-row-between uc-blurred-row" : "uc-row-between"}
                style={{ padding: "8px 0", flexWrap: "nowrap" }}
              >
                <span
                  className="uc-truncate"
                  style={{
                    fontWeight: item.status === "active" ? 500 : 400,
                    color: item.status === "active" ? "var(--uc-ink)" : "var(--uc-ink-2)",
                  }}
                >
                  {item.label}
                </span>
                <span className="uc-nowrap" style={{ fontWeight: 500, color: badgeColor, flexShrink: 0 }}>
                  {badgeText}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
