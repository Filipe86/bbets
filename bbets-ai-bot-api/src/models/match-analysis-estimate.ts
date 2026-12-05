export interface MatchAnalysisEstimate {
  xgHome: number;
  xgAway: number;
  modelProbabilities: [number, number, number];
  likelyResults: Array<{score: string; probability: number}>;
  summary: string;
}
