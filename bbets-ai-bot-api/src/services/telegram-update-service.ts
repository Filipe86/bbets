import {FieldValue, getFirestore} from "firebase-admin/firestore";
import type {PublishedTip} from "../models/published-tip";
import {
  isTelegramApiResponse,
  type TelegramSendMessageRequest,
} from "../models/telegram-api";
import type {TelegramUpdate} from "../models/telegram-update";
import {analyzeMatchesForDate} from "./zulubet-analysis-service";

const TELEGRAM_MAX_MESSAGE_LENGTH = 4096;
const TIP_CHANNEL_ID = -1004477913728;
const TIP_TITLE = "⚽️ BBets AI Tips";
const INVALID_ANALYSIS_DATE_MESSAGE =
  "Data inválida. Formatos: AAAA-MM-DD, DD/MM/AAAA ou DD-MM-AAAA.";
const TIP_EV_KELLY_LINE = new RegExp(
  "^[\\t ]*(?:📈\\s*)?EV:\\s*[-+]?\\d+(?:[.,]\\d+)?%\\s*\\|\\s*" +
    "Kelly(?:\\s+1/4)?:\\s*[-+]?\\d+(?:[.,]\\d+)?%[\\t ]*(?:\\r?\\n|$)",
  "gim"
);

/**
 * @param {string | undefined} text Telegram message text.
 * @return {string | undefined} Normalized Telegram command.
 */
function getCommand(text: string | undefined): string | undefined {
  return text?.trim().split(/\s+/, 1)[0]?.toLowerCase().replace(/@.+$/, "");
}

/**
 * @param {string | undefined} text Telegram command message text.
 * @param {string | undefined} replyContent Text or caption from the replied-to
 *   message.
 * @return {string} Tip content from the command or replied message.
 */
function getTipContent(
  text: string | undefined,
  replyContent: string | undefined
): string {
  const commandContent =
    text?.trim().replace(/^\/tip(?:@\S+)?/i, "").trim() ?? "";
  const content = commandContent || replyContent?.trim() || "";
  const cleanedContent = content.replace(TIP_EV_KELLY_LINE, "")
    .replace(/\n{3,}/g, "\n\n").trim();
  const lines = cleanedContent.split(/\r?\n/);
  const competition = lines.find((line) => /^\s*🏆\s*\S/.test(line));
  const kickoff = lines.find((line) => /^\s*⏰\s*\S/.test(line));
  const tip = lines.find((line) => /^\s*💡\s*Palpite:\s*\S/.test(line));
  const odds = lines.find((line) => /^\s*💹\s*Odds:\s*\S/.test(line));

  if (!competition || !kickoff || !tip || !odds) {
    return cleanedContent;
  }

  const kickoffIndex = lines.indexOf(kickoff);
  const tipIndex = lines.indexOf(tip);
  const match = lines.slice(kickoffIndex + 1, tipIndex)
    .find((line) => line.trim());
  if (!match) {
    return cleanedContent;
  }

  return [
    competition.trim(),
    kickoff.trim(),
    match.trim(),
    tip.trim(),
    odds.trim(),
  ].join("\n");
}

/**
 * @param {string} value Date supplied to /analisar.
 * @return {Date | undefined} Parsed UTC date, or undefined for invalid input.
 */
function parseAnalysisDate(value: string): Date | undefined {
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const dayFirstDate = /^(\d{2})([-/])(\d{2})\2(\d{4})$/.exec(value);
  const year = Number(isoDate?.[1] ?? dayFirstDate?.[4]);
  const month = Number(isoDate?.[2] ?? dayFirstDate?.[3]);
  const day = Number(isoDate?.[3] ?? dayFirstDate?.[1]);

  if ((!isoDate && !dayFirstDate) || year < 1000) {
    return undefined;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day) {
    return undefined;
  }
  return date;
}

/**
 * @param {string | undefined} text Telegram message text.
 * @return {string} Response corresponding to the received command.
 */
function getCommandResponse(text: string | undefined): string {
  switch (getCommand(text)) {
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
    const requestBody: TelegramSendMessageRequest = {
      chat_id: chatId,
      text,
    };
    response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(requestBody),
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

/**
 * @param {string} text Full analysis response.
 * @return {string[]} One Telegram message per game.
 */
function splitAnalysisByGame(text: string): string[] {
  const [heading, ...games] = text.split("\n\n");
  if (games.length === 0) {
    return [text];
  }

  const messages = games.map((game, index) =>
    index === 0 ? `${heading}\n\n${game}` : game
  );
  if (messages.some((message) =>
    message.length > TELEGRAM_MAX_MESSAGE_LENGTH
  )) {
    throw new Error("Telegram analysis game exceeds the message limit");
  }
  return messages;
}

/**
 * @param {TelegramUpdate} update A validated Telegram update.
 * @param {string} botToken Telegram Bot API token.
 * @param {string} geminiApiKey Gemini API key.
 */
export async function handleTelegramUpdate(
  update: TelegramUpdate,
  botToken: string,
  geminiApiKey: string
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
  const command = getCommand(update.message.text);
  if (command === "/tip") {
    const tipContent = getTipContent(
      update.message.text,
      update.message.reply_to_message?.text ||
        update.message.reply_to_message?.caption
    );
    if (!tipContent) {
      await sendTelegramMessage(
        chatId,
        "Envie o conteúdo após /tip ou responda à mensagem com /tip.",
        botToken
      );
      return;
    }

    const tipMessage = `${TIP_TITLE}\n\n${tipContent}`;
    if (tipMessage.length > TELEGRAM_MAX_MESSAGE_LENGTH) {
      await sendTelegramMessage(
        chatId,
        "O conteúdo da dica excede o limite de tamanho do Telegram.",
        botToken
      );
      return;
    }

    await sendTelegramMessage(TIP_CHANNEL_ID, tipMessage, botToken);
    try {
      const tip: PublishedTip = {
        content: tipContent,
        telegramUpdateId: update.update_id,
        sourceChatId: chatId,
        sourceMessageId: update.message.message_id,
        channelId: TIP_CHANNEL_ID,
        publishedAt: FieldValue.serverTimestamp(),
      };
      await getFirestore().collection("tips").add(tip);
    } catch (error) {
      console.error("Failed to save published tip to Firestore", {
        updateId: update.update_id,
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      throw new Error("Failed to save published tip to Firestore");
    }
    await sendTelegramMessage(chatId, "Dica publicada no canal.", botToken);
    return;
  }

  if (command !== "/analisar") {
    await sendTelegramMessage(
      chatId,
      getCommandResponse(update.message.text),
      botToken
    );
    return;
  }

  const dateArguments = update.message.text?.trim().split(/\s+/).slice(1) ?? [];
  let analysisDate: Date | undefined;
  if (dateArguments.length > 1) {
    await sendTelegramMessage(
      chatId,
      INVALID_ANALYSIS_DATE_MESSAGE,
      botToken
    );
    return;
  }
  if (dateArguments.length === 1) {
    const dateArgument = dateArguments[0];
    analysisDate = dateArgument === undefined ?
      undefined : parseAnalysisDate(dateArgument);
    if (!analysisDate) {
      await sendTelegramMessage(
        chatId,
        INVALID_ANALYSIS_DATE_MESSAGE,
        botToken
      );
      return;
    }
  }

  const acknowledgement = analysisDate ?
    `A analisar os jogos do dia ${analysisDate.toISOString().slice(0, 10)}...` :
    "A analisar os jogos do dia de hoje...";
  await sendTelegramMessage(chatId, acknowledgement, botToken);

  let analysis: string;
  try {
    analysis = await analyzeMatchesForDate(analysisDate, geminiApiKey);
  } catch (error) {
    console.error("Zulubet and Gemini analysis failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    analysis =
      "Não foi possível obter a análise dos jogos. " +
      "Tente novamente mais tarde.";
  }

  for (const message of splitAnalysisByGame(analysis)) {
    await sendTelegramMessage(chatId, message, botToken);
  }
}
