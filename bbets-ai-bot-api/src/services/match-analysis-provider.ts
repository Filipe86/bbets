import type {MatchAnalysis} from "../models/match-analysis";

export interface MatchAnalysisProvider {
  analyzeMatch(
    homeTeam: string,
    awayTeam: string,
    league: string,
    matchDate: string
  ): Promise<MatchAnalysis>;
}
