import type {
  TelegramSendMessageRequest,
} from "../models/telegram-send-message-request";
import {isTelegramApiResponse} from "./telegram-api-response-validator";
import type {MessageNotifier} from "./message-notifier";

/**
 * Sends Telegram Bot API messages.
 */
export class TelegramApiNotifier implements MessageNotifier {
  readonly maxMessageLength = 4096;

  /**
   * @param {string} botToken Telegram Bot API token.
   * @param {Function} fetchImpl Fetch implementation.
   */
  constructor(
    private readonly botToken: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  /**
   * @param {number} chatId Telegram chat identifier.
   * @param {string} text Message to send.
   * @return {Promise<void>} Resolves after Telegram accepts the message.
   */
  async send(chatId: number, text: string): Promise<void> {
    let response: Response;
    try {
      const body: TelegramSendMessageRequest = {chat_id: chatId, text};
      response = await this.fetchImpl(
        `https://api.telegram.org/bot${this.botToken}/sendMessage`,
        {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(10_000),
        }
      );
    } catch (error) {
      console.error("Telegram sendMessage request failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      throw new Error("Telegram sendMessage request failed");
    }

    let result: unknown;
    try {
      result = await response.json();
    } catch {
      console.error("Telegram sendMessage returned an invalid response", {
        status: response.status,
      });
      throw new Error("Telegram sendMessage returned an invalid response");
    }
    if (!response.ok || !isTelegramApiResponse(result) || !result.ok) {
      console.error("Telegram sendMessage failed", {status: response.status});
      throw new Error("Telegram sendMessage failed");
    }
  }
}
