import type {AnalyzeMatchesCommand} from "../models/analyze-matches-command";
import type {MatchAnalysisReport} from "../models/match-analysis-report";
import type {PublishTipCommand} from "../models/publish-tip-command";

export interface CommandService {
  publishTip(command: PublishTipCommand): Promise<void>;
  analyzeMatches(command: AnalyzeMatchesCommand): Promise<MatchAnalysisReport>;
}
