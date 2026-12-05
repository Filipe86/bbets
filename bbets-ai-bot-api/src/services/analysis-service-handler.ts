import type {MatchAnalysisService} from "./match-analysis-service";
import type {MatchAnalysisReport} from "../models/match-analysis-report";

/**
 * @param {Date | undefined} date Validated match date.
 * @param {MatchAnalysisService} analysisService Match analysis service.
 * @return {Promise<MatchAnalysisReport>} Match analysis results.
 */
export async function getMatchAnalysis(
  date: Date | undefined,
  analysisService: MatchAnalysisService
): Promise<MatchAnalysisReport> {
  return analysisService.analyzeMatchesForDate(date);
}
