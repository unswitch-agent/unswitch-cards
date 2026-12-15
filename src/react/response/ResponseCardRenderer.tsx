import type { ResponseCardPropsMap } from "../../core/schemas.js";
import type { ResponseCardName } from "../../core/types.js";
import { ChangeSummary } from "./ChangeSummary.js";
import { CitedAnswer } from "./CitedAnswer.js";
import { ComparisonBars } from "./ComparisonBars.js";
import { DecisionCard } from "./DecisionCard.js";
import { DraftCard } from "./DraftCard.js";
import { ProgressTracker } from "./ProgressTracker.js";
import { RadialGauge } from "./RadialGauge.js";
import { RecommendationCard } from "./RecommendationCard.js";
import { ReviewThread } from "./ReviewThread.js";

export interface ResponseCardRendererProps<K extends ResponseCardName = ResponseCardName> {
  type: K;
  props: ResponseCardPropsMap[K];
  frameless?: boolean;
  className?: string;
}

/** Renders any validated `@unswitch/cards` response card by name. */
export function ResponseCardRenderer<K extends ResponseCardName>({
  type,
  props,
  frameless,
  className,
}: ResponseCardRendererProps<K>) {
  switch (type) {
    case "ChangeSummary":
      return <ChangeSummary {...(props as ResponseCardPropsMap["ChangeSummary"])} frameless={frameless} className={className} />;
    case "RecommendationCard":
      return <RecommendationCard {...(props as ResponseCardPropsMap["RecommendationCard"])} frameless={frameless} className={className} />;
    case "DecisionCard":
      return <DecisionCard {...(props as ResponseCardPropsMap["DecisionCard"])} frameless={frameless} className={className} />;
    case "DraftCard":
      return <DraftCard {...(props as ResponseCardPropsMap["DraftCard"])} frameless={frameless} className={className} />;
    case "ProgressTracker":
      return <ProgressTracker {...(props as ResponseCardPropsMap["ProgressTracker"])} frameless={frameless} className={className} />;
    case "CitedAnswer":
      return <CitedAnswer {...(props as ResponseCardPropsMap["CitedAnswer"])} frameless={frameless} className={className} />;
    case "ReviewThread":
      return <ReviewThread {...(props as ResponseCardPropsMap["ReviewThread"])} frameless={frameless} className={className} />;
    case "RadialGauge":
      return <RadialGauge {...(props as ResponseCardPropsMap["RadialGauge"])} frameless={frameless} className={className} />;
    case "ComparisonBars":
      return <ComparisonBars {...(props as ResponseCardPropsMap["ComparisonBars"])} frameless={frameless} className={className} />;
  }
}
