import type {MatchAnalysis} from "./match-analysis";
import type {MatchCandidate} from "./match-candidate";

export interface AnalyzedMatch {
  match: MatchCandidate;
  analysis: MatchAnalysis;
}
