import type {InboundMessage} from "../models/inbound-message";
import type {MessageNotifier} from "../repositories/message-notifier";
import type {
  CommandService,
} from "../services/command-service";
import {getCommand, getCommandResponse} from "./command-parser";
import {handleAnalysisController} from "./analysis-command-controller";
import {handleTipController} from "./tip-command-controller";

/**
 * Maps inbound messages and dispatches normalized commands.
 */
export class CommandController {
  /**
   * @param {CommandService} service Validated command service.
   * @param {MessageNotifier} notifier Message output adapter.
   */
  constructor(
    private readonly service: CommandService,
    private readonly notifier: MessageNotifier
  ) {}

  /**
   * @param {InboundMessage | undefined} message Mapped inbound message.
   * @return {Promise<void>} Resolves after dispatching the command.
   */
  async handle(message: InboundMessage | undefined): Promise<void> {
    if (!message) {
      return;
    }
    console.info("Inbound message received", {
      updateId: message.updateId,
      chatId: message.chatId,
      messageId: message.messageId,
    });
    const command = getCommand(message.text);
    if (command === "/tip") {
      await handleTipController(message, this.service, this.notifier);
    } else if (command === "/analisar") {
      await handleAnalysisController(
        message.chatId, message.text, this.service, this.notifier
      );
    } else {
      await this.notifier.send(
        message.chatId, getCommandResponse(message.text)
      );
    }
  }
}
