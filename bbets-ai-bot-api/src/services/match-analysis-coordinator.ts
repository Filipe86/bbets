import type {AnalyzedMatch} from "../models/analyzed-match";
import type {MatchAnalysisReport} from "../models/match-analysis-report";
import type {MatchAnalysisProvider} from "./match-analysis-provider";
import type {MatchAnalysisService} from "./match-analysis-service";
import type {MatchPageRepository} from "../repositories/match-page-repository";
import {parseMatchCandidates} from "./match-candidate-parser";
import {selectCandidates} from "./match-candidate-selection";

/**
 * Coordinates match retrieval, analysis, and report creation.
 */
export class MatchAnalysisCoordinator implements MatchAnalysisService {
  /**
   * @param {MatchPageRepository} pageProvider Page source.
   * @param {MatchAnalysisProvider} matchAnalysisProvider Match analyzer.
   */
  constructor(
    private readonly pageProvider: MatchPageRepository,
    private readonly matchAnalysisProvider: MatchAnalysisProvider
  ) {}

  /**
   * @param {Date} date Match date.
   * @return {Promise<MatchAnalysisReport>} Match analysis report.
   */
  async analyzeMatchesForDate(
    date: Date = new Date()
  ): Promise<MatchAnalysisReport> {
    const html = await this.pageProvider.fetchMatchPage(date);
    const candidates = parseMatchCandidates(html);
    if (candidates.length === 0) {
      return {qualified: false, matches: []};
    }
    const {qualified, selected} = selectCandidates(candidates);
    const matches: AnalyzedMatch[] = await Promise.all(
      selected.map(async (match) => {
        const teams = match.match.split(/\s+-\s+/, 2);
        const home = teams[0]?.trim();
        const away = teams[1]?.trim();
        if (!home || !away) {
          throw new Error(`Unable to identify teams in match: ${match.match}`);
        }
        return {
          match,
          analysis: await this.matchAnalysisProvider.analyzeMatch(
            home,
            away,
            match.league,
            date.toISOString().slice(0, 10)
          ),
        };
      })
    );
    return {qualified: qualified.length > 0, matches};
  }
}
