import type {MatchAnalysis} from "../models/match-analysis";
import type {
  MatchAnalysisRepository,
} from "../repositories/match-analysis-repository";
import type {MatchAnalysisProvider} from "./match-analysis-provider";
import {analyzeMatch} from "./match-analysis-calculation";

/**
 * Repository-backed implementation of match outcome analysis.
 */
export class MatchAnalysisProviderService implements MatchAnalysisProvider {
  /**
   * @param {MatchAnalysisRepository} repository Analysis repository.
   */
  constructor(
    private readonly repository: MatchAnalysisRepository
  ) {}

  /**
   * @param {string} homeTeam Home team name.
   * @param {string} awayTeam Away team name.
   * @param {string} league Competition name.
   * @param {string} matchDate Match date.
   * @return {Promise<MatchAnalysis>} Match analysis.
   */
  async analyzeMatch(
    homeTeam: string,
    awayTeam: string,
    league: string,
    matchDate: string
  ): Promise<MatchAnalysis> {
    return analyzeMatch(
      homeTeam,
      awayTeam,
      league,
      matchDate,
      this.repository
    );
  }
}
