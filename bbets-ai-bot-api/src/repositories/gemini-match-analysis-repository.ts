import type {MatchAnalysisEstimate} from "../models/match-analysis-estimate";
import {buildMatchAnalysisPrompt} from "./gemini-analysis-prompt";
import {parseMatchAnalysis} from "./gemini-analysis-response-parser";
import type {TextGenerationRepository} from "./text-generation-repository";
import type {MatchAnalysisRepository} from "./match-analysis-repository";

/**
 * Adapts the model API response to the application analysis contract.
 */
export class GeminiMatchAnalysisRepository implements MatchAnalysisRepository {
  /**
   * @param {TextGenerationRepository} generator Provider text generator.
   */
  constructor(private readonly generator: TextGenerationRepository) {}

  /**
   * @param {string} homeTeam Home team name.
   * @param {string} awayTeam Away team name.
   * @param {string} league Competition name.
   * @param {string} matchDate Match date in ISO format.
   * @return {Promise<MatchAnalysisEstimate>} Parsed match estimate.
   */
  async estimateMatch(
    homeTeam: string,
    awayTeam: string,
    league: string,
    matchDate: string
  ): Promise<MatchAnalysisEstimate> {
    const prompts = buildMatchAnalysisPrompt(
      homeTeam, awayTeam, league, matchDate
    );
    const response = await this.generator.generate(
      prompts.systemPrompt, prompts.userPrompt
    );
    return parseMatchAnalysis(response);
  }
}
