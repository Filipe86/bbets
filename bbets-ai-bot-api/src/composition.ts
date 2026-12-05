import {
  FirestoreTipRepository,
} from "./repositories/firestore-tip-repository";
import {
  GeminiAnalysisApiRepository,
} from "./repositories/gemini-analysis-api-repository";
import {
  GeminiMatchAnalysisRepository,
} from "./repositories/gemini-match-analysis-repository";
import {TelegramApiNotifier} from "./repositories/telegram-api-notifier";
import {
  ZulubetMatchPageRepository,
} from "./repositories/zulubet-match-page-repository";
import {
  MatchAnalysisProviderService,
} from "./services/match-analysis-provider-service";
import {
  DefaultCommandService,
} from "./services/command-service-implementation";
import {
  MatchAnalysisCoordinator,
} from "./services/match-analysis-coordinator";
import {CommandController} from "./controllers/command-controller";

/**
 * Composes production adapters and application services for the webhook.
 * @param {string} botToken Bot API token.
 * @param {string} analysisApiKey Analysis provider API key.
 * @return {CommandController} Configured webhook controller.
 */
export function createCommandController(
  botToken: string,
  analysisApiKey: string
): CommandController {
  const notifier = new TelegramApiNotifier(botToken);
  const analysisService = new MatchAnalysisCoordinator(
    new ZulubetMatchPageRepository(),
    new MatchAnalysisProviderService(
      new GeminiMatchAnalysisRepository(
        new GeminiAnalysisApiRepository(analysisApiKey)
      )
    )
  );
  const service = new DefaultCommandService(
    new FirestoreTipRepository(), analysisService
  );
  return new CommandController(service, notifier);
}
