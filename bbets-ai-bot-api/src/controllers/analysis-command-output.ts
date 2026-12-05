import type {AnalyzeMatchesCommand} from "../models/analyze-matches-command";
import type {MessageNotifier} from "../repositories/message-notifier";
import type {
  CommandService,
} from "../services/command-service";
import {splitAnalysisByGame} from "./analysis-message-splitter";
import {formatAnalysisReport} from "./analysis-report-formatter";

/**
 * Runs analysis and sends the formatted response.
 * @param {AnalyzeMatchesCommand} command Validated analysis command.
 * @param {CommandService} service Match-analysis service.
 * @param {MessageNotifier} notifier Message output adapter.
 * @return {Promise<void>} Resolves after sending all analysis messages.
 */
export async function sendAnalysisOutput(
  command: AnalyzeMatchesCommand,
  service: CommandService,
  notifier: MessageNotifier
): Promise<void> {
  const acknowledgement = command.date ?
    `A analisar os jogos do dia ${command.date.toISOString().slice(0, 10)}...` :
    "A analisar os jogos do dia de hoje...";
  await notifier.send(command.chatId, acknowledgement);
  let analysis: string;
  try {
    const report = await service.analyzeMatches(command);
    analysis = formatAnalysisReport(report);
  } catch (error) {
    console.error("Match analysis failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    analysis = "Não foi possível obter a análise dos jogos. " +
      "Tente novamente mais tarde.";
  }
  for (const part of splitAnalysisByGame(
    analysis, notifier.maxMessageLength
  )) {
    await notifier.send(command.chatId, part);
  }
}
