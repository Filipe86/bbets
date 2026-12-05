import type {MessageNotifier} from "../repositories/message-notifier";
import type {
  CommandService,
} from "../services/command-service";
import {sendAnalysisOutput} from "./analysis-command-output";
import {
  INVALID_ANALYSIS_DATE_MESSAGE,
  parseAnalysisDate,
} from "./command-parser";

/**
 * Validates an analysis date and emits controller output.
 * @param {number} chatId Message destination identifier.
 * @param {string | undefined} text Command text.
 * @param {CommandService} service Analysis service.
 * @param {MessageNotifier} notifier Message output adapter.
 * @return {Promise<void>} Resolves after processing analysis.
 */
export async function handleAnalysisController(
  chatId: number,
  text: string | undefined,
  service: CommandService,
  notifier: MessageNotifier
): Promise<void> {
  const args = text?.trim().split(/\s+/).slice(1) ?? [];
  const date = args.length === 1 && args[0] ?
    parseAnalysisDate(args[0]) : undefined;
  if (args.length > 1 || (args.length === 1 && !date)) {
    await notifier.send(chatId, INVALID_ANALYSIS_DATE_MESSAGE);
    return;
  }
  await sendAnalysisOutput({
    chatId,
    ...(date === undefined ? {} : {date}),
  }, service, notifier);
}
