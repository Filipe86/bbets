import type {MatchAnalysisReport} from "../models/match-analysis-report";

export interface MatchAnalysisService {
  analyzeMatchesForDate(date?: Date): Promise<MatchAnalysisReport>;
}
