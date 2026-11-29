import type {TelegramUpdate} from "../models/telegram-update";
import {analyzeTodayMatches} from "./zulubet-analysis-service";

const TELEGRAM_MAX_MESSAGE_LENGTH = 4096;

/**
 * @param {string | undefined} text Telegram message text.
 * @return {string | undefined} Normalized Telegram command.
 */
function getCommand(text: string | undefined): string | undefined {
  return text?.trim().split(/\s+/, 1)[0].toLowerCase().replace(/@.+$/, "");
}

/**
 * @param {string | undefined} text Telegram message text.
 * @return {string} Response corresponding to the received command.
 */
function getCommandResponse(text: string | undefined): string {
  switch (getCommand(text)) {
  case "/tip":
    return "Dica solicitada. Aguarde enquanto preparo sua tip.";
  case "/relatorio":
    return "Relatório solicitado. Aguarde enquanto preparo o relatório.";
  default:
    return "Comando não reconhecido. Use /analisar, /tip ou /relatorio.";
  }
}

/**
 * @param {number} chatId Telegram chat identifier.
 * @param {string} text Message to send.
 * @param {string} botToken Telegram Bot API token.
 */
async function sendTelegramMessage(
  chatId: number,
  text: string,
  botToken: string
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({chat_id: chatId, text}),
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

  if (!response.ok || typeof result !== "object" || result === null ||
    !("ok" in result) || result.ok !== true) {
    console.error("Telegram sendMessage failed", {status: response.status});
    throw new Error("Telegram sendMessage failed");
  }
}

/**
 * @param {string} text Full analysis response.
 * @return {string[]} Chunks within Telegram's message length limit.
 */
function splitTelegramMessage(text: string): string[] {
  const paragraphs = text.split("\n\n");
  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    const next = current ? `${current}\n\n${paragraph}` : paragraph;
    if (next.length <= TELEGRAM_MAX_MESSAGE_LENGTH) {
      current = next;
      continue;
    }

    if (current) {
      chunks.push(current);
    }

    const continuation = chunks.length > 0 ? "Continuação:\n\n" : "";
    current = `${continuation}${paragraph}`;
    if (current.length > TELEGRAM_MAX_MESSAGE_LENGTH) {
      throw new Error("Telegram analysis paragraph exceeds the message limit");
    }
  }

  if (current) {
    chunks.push(current);
  }
  return chunks;
}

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

  const chatId = update.message.chat.id;
  if (getCommand(update.message.text) !== "/analisar") {
    await sendTelegramMessage(
      chatId,
      getCommandResponse(update.message.text),
      botToken
    );
    return;
  }

  await sendTelegramMessage(
    chatId,
    "A analisar os jogos do dia de hoje...",
    botToken
  );

  let analysis: string;
  try {
    analysis = await analyzeTodayMatches();
  } catch (error) {
    console.error("Today's Zulubet analysis failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    analysis =
      "Não foi possível obter a análise dos jogos de hoje. " +
      "Tente novamente mais tarde.";
  }

  for (const message of splitTelegramMessage(analysis)) {
    await sendTelegramMessage(chatId, message, botToken);
  }
}
