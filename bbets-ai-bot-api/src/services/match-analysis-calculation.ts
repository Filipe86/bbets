import type {MatchAnalysis} from "../models/match-analysis";
import type {MatchAnalysisEstimate} from "../models/match-analysis-estimate";
import type {
  MatchAnalysisRepository,
} from "../repositories/match-analysis-repository";
import {
  calculateOutcomeProbabilities,
} from "./match-outcome-probability-calculator";

/**
 * Adds calculated outcome probabilities to a provider-neutral estimate.
 * @param {string} homeTeam Home team name.
 * @param {string} awayTeam Away team name.
 * @param {string} league Competition name.
 * @param {string} matchDate Match date in ISO format.
 * @param {MatchAnalysisRepository} repository Analysis repository.
 * @return {Promise<MatchAnalysis>} Match analysis.
 */
export async function analyzeMatch(
  homeTeam: string,
  awayTeam: string,
  league: string,
  matchDate: string,
  repository: MatchAnalysisRepository
): Promise<MatchAnalysis> {
  const estimate: MatchAnalysisEstimate = await repository.estimateMatch(
    homeTeam, awayTeam, league, matchDate
  );
  return {
    ...estimate,
    probabilities: calculateOutcomeProbabilities(
      estimate.xgHome,
      estimate.xgAway
    ),
  };
}
