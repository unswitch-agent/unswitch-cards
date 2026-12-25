import type { ReactNode } from "react";

/** What a host can add to a page. A tile never acts by itself: it says what the person chose, and the host decides. */
export interface Actions {
  /** The host's own controls, above the rows or next to the calendar's. */
  tools?: ReactNode;
  /** Instead of “Nothing here”, such as while the host is still reading. */
  empty?: ReactNode;
  /** The message, task or event the person is on, or none. */
  onPick?: (id: string | undefined) => void;
  /** Shows the details of a task or an event: a double click, or its own button. */
  onOpen?: (id: string) => void;
}

/** A few choices in a row. The chosen one is filled, so it never depends on color alone. */
export function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: ReactNode; count?: number }[]; onChange: (value: T) => void }) {
  return (
    <div className="uc-choices" role="group" aria-label={label}>
      {options.map(option => (
        <button key={option.value} type="button" className="uc-choice" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}{option.count !== undefined && <span>{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
