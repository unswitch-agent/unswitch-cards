import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  DEFAULT_CARD_STRINGS,
  type CardIntent,
  type CardStrings,
  type CardSurface,
} from "../../core/types.js";

export interface AgentCardsHostValue {
  surface: CardSurface;
  locale: string;
  strings: CardStrings;
  reducedMotion: boolean;
  onIntent?: (intent: CardIntent) => void;
}

const DEFAULT_HOST: AgentCardsHostValue = {
  surface: "inline",
  locale: "en",
  strings: DEFAULT_CARD_STRINGS,
  reducedMotion: false,
};

const AgentCardsContext = createContext<AgentCardsHostValue>(DEFAULT_HOST);

export interface AgentCardsProviderProps {
  surface?: CardSurface;
  locale?: string;
  strings?: Partial<CardStrings>;
  reducedMotion?: boolean;
  theme?: "light" | "dark";
  onIntent?: (intent: CardIntent) => void;
  className?: string;
  children: ReactNode;
}

export function AgentCardsProvider({
  surface = "inline",
  locale = "en",
  strings,
  reducedMotion = false,
  theme,
  onIntent,
  className,
  children,
}: AgentCardsProviderProps) {
  const value = useMemo<AgentCardsHostValue>(
    () => ({
      surface,
      locale,
      strings: strings ? { ...DEFAULT_CARD_STRINGS, ...strings } : DEFAULT_CARD_STRINGS,
      reducedMotion,
      onIntent,
    }),
    [surface, locale, strings, reducedMotion, onIntent],
  );

  return (
    <AgentCardsContext.Provider value={value}>
      <div
        className={className ? `uc-root ${className}` : "uc-root"}
        data-uc-surface={surface}
        data-uc-theme={theme}
        data-uc-reduced-motion={reducedMotion ? "true" : undefined}
      >
        {children}
      </div>
    </AgentCardsContext.Provider>
  );
}

export function useCardHost(): AgentCardsHostValue {
  return useContext(AgentCardsContext);
}
