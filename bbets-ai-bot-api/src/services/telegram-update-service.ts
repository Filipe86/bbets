import type {TelegramUpdate} from "../models/telegram-update";

/**
 * @param {TelegramUpdate} update A validated Telegram update.
 * @param {string} botToken Telegram Bot API token.
 */
export async function handleTelegramUpdate(
  update: TelegramUpdate,
  botToken: string
): Promise<void> {
  if (!update.message) {
    return;
  }

  console.info("Telegram message received", {
    updateId: update.update_id,
    chatId: update.message.chat.id,
    messageId: update.message.message_id,
  });

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        chat_id: update.message.chat.id,
        text: "Your message was received. The bot is working!",
      }),
    }
  );
  const result: unknown = await response.json();
  const description =
    typeof result === "object" && result !== null && "description" in result &&
    typeof result.description === "string" ?
      result.description :
      `HTTP ${response.status}`;

  if (!response.ok || typeof result !== "object" || result === null ||
    !("ok" in result) || result.ok !== true) {
    throw new Error(`Telegram sendMessage failed: ${description}`);
  }
}
