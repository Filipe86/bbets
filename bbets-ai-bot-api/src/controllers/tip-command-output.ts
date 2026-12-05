import type {PublishTipCommand} from "../models/publish-tip-command";
import type {MessageNotifier} from "../repositories/message-notifier";
import type {
  CommandService,
} from "../services/command-service";

const TIP_TITLE = "⚽️ BBets AI Tips";
/**
 * Sends tip publication output around the business operation.
 * @param {PublishTipCommand} command Validated tip command.
 * @param {CommandService} service Tip publishing service.
 * @param {MessageNotifier} notifier Message output adapter.
 * @return {Promise<void>} Resolves after publication and confirmation.
 */
export async function publishTipOutput(
  command: PublishTipCommand,
  service: CommandService,
  notifier: MessageNotifier
): Promise<void> {
  const text = `${TIP_TITLE}\n\n${command.content}`;
  if (text.length > notifier.maxMessageLength) {
    await notifier.send(
      command.chatId,
      "O conteúdo da dica excede o limite de tamanho."
    );
    return;
  }
  await notifier.send(command.channelId, text);
  await service.publishTip(command);
  await notifier.send(command.chatId, "Dica publicada no canal.");
}
