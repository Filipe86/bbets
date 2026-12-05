import type {MatchAnalysisEstimate} from "../models/match-analysis-estimate";

export interface MatchAnalysisRepository {
  estimateMatch(
    homeTeam: string,
    awayTeam: string,
    league: string,
    matchDate: string
  ): Promise<MatchAnalysisEstimate>;
}
