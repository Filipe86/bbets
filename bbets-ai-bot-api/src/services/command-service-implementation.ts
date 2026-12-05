import type {AnalyzeMatchesCommand} from "../models/analyze-matches-command";
import type {MatchAnalysisReport} from "../models/match-analysis-report";
import type {PublishTipCommand} from "../models/publish-tip-command";
import type {TipRepository} from "../repositories/tip-repository";
import type {MatchAnalysisService} from "./match-analysis-service";
import type {CommandService} from "./command-service";
import {getMatchAnalysis} from "./analysis-service-handler";
import {persistTip} from "./tip-publishing-service";

/**
 * Handles validated commands through injected business services and repos.
 */
export class DefaultCommandService implements CommandService {
  /**
   * @param {TipRepository} tipRepository Published-tip repository.
   * @param {MatchAnalysisService} matchAnalysisService Match analysis service.
   */
  constructor(
    private readonly tipRepository: TipRepository,
    private readonly matchAnalysisService: MatchAnalysisService
  ) {}

  /**
   * @param {PublishTipCommand} command Validated tip command.
   * @return {Promise<void>} Resolves after persistence.
   */
  async publishTip(command: PublishTipCommand): Promise<void> {
    await persistTip(command, this.tipRepository);
  }

  /**
   * @param {AnalyzeMatchesCommand} command Validated analysis command.
   * @return {Promise<MatchAnalysisReport>} Match analysis results.
   */
  async analyzeMatches(
    command: AnalyzeMatchesCommand
  ): Promise<MatchAnalysisReport> {
    return getMatchAnalysis(command.date, this.matchAnalysisService);
  }
}
