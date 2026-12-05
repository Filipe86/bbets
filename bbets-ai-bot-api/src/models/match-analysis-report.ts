import type {AnalyzedMatch} from "./analyzed-match";

export interface MatchAnalysisReport {
  qualified: boolean;
  matches: AnalyzedMatch[];
}
