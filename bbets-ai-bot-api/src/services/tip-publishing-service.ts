import type {PublishedTip} from "../models/published-tip";
import type {PublishTipCommand} from "../models/publish-tip-command";
import type {TipRepository} from "../repositories/tip-repository";

/**
 * @param {PublishTipCommand} command Validated tip command.
 * @param {TipRepository} repository Published-tip repository.
 * @return {Promise<void>} Resolves after persisting the tip.
 */
export async function persistTip(
  command: PublishTipCommand,
  repository: TipRepository
): Promise<void> {
  const {chatId, channelId, updateId, messageId, content} = command;
  try {
    const tip: PublishedTip = {
      content,
      telegramUpdateId: updateId,
      sourceChatId: chatId,
      sourceMessageId: messageId,
      channelId,
    };
    await repository.publish(tip);
  } catch (error) {
    console.error("Failed to save published tip", {
      updateId,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    throw new Error("Failed to save published tip");
  }
}
