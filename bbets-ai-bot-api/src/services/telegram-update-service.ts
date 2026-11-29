import type {TelegramUpdate} from "../models/telegram-update";

/**
 * @param {string | undefined} text Telegram message text.
 * @return {string} Response corresponding to the received command.
 */
function getCommandResponse(text: string | undefined): string {
  const command = text?.trim().split(/\s+/, 1)[0]
    .toLowerCase()
    .replace(/@.+$/, "");

  switch (command) {
  case "/analisar":
    return "Análise solicitada. Aguarde enquanto preparo o resultado.";
  case "/tip":
    return "Dica solicitada. Aguarde enquanto preparo sua tip.";
  case "/relatorio":
    return "Relatório solicitado. Aguarde enquanto preparo o relatório.";
  default:
    return "Comando não reconhecido. Use /analisar, /tip ou /relatorio.";
  }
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

  let response: Response;
  try {
    response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          chat_id: update.message.chat.id,
          text: getCommandResponse(update.message.text),
        }),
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
