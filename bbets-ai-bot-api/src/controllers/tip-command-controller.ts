import type {InboundMessage} from "../models/inbound-message";
import type {MessageNotifier} from "../repositories/message-notifier";
import type {
  CommandService,
} from "../services/command-service";
import {getTipContent} from "./tip-content-parser";
import {publishTipOutput} from "./tip-command-output";

const TIP_CHANNEL_ID = -1004477913728;
const EMPTY_TIP_MESSAGE =
  "Envie o conteúdo após /tip ou responda à mensagem com /tip.";

/**
 * Validates tip content and sends the corresponding controller output.
 * @param {InboundMessage} message Mapped inbound message.
 * @param {CommandService} service Tip service.
 * @param {MessageNotifier} notifier Message output adapter.
 * @return {Promise<void>} Resolves after processing the command.
 */
export async function handleTipController(
  message: InboundMessage,
  service: CommandService,
  notifier: MessageNotifier
): Promise<void> {
  const content = getTipContent(message.text, message.replyText ||
    message.replyCaption);
  if (!content) {
    await notifier.send(message.chatId, EMPTY_TIP_MESSAGE);
    return;
  }
  await publishTipOutput({
    chatId: message.chatId,
    channelId: TIP_CHANNEL_ID,
    updateId: message.updateId,
    messageId: message.messageId,
    content,
  }, service, notifier);
}
