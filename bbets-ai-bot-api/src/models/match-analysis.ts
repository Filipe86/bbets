import type {MatchAnalysisEstimate} from "./match-analysis-estimate";

export interface MatchAnalysis extends MatchAnalysisEstimate {
  probabilities: [number, number, number];
}
