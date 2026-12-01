import type {TelegramMessage, TelegramReplyMessage} from "./telegram-message";
import type {TelegramUpdate} from "./telegram-update";

/**
 * @param {unknown} value Candidate value.
 * @return {boolean} Whether the value is a non-array object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value Candidate reply message.
 * @return {boolean} Whether reply text and caption fields are valid.
 */
function isTelegramReplyMessage(value: unknown): value is TelegramReplyMessage {
  return isRecord(value) &&
    (value.text === undefined ||
      (typeof value.text === "string" && value.text.length <= 4096)) &&
    (value.caption === undefined ||
      (typeof value.caption === "string" && value.caption.length <= 4096));
}

/**
 * @param {unknown} value Candidate value.
 * @return {boolean} Whether required Telegram message fields exist.
 */
function isTelegramMessage(value: unknown): value is TelegramMessage {
  return isRecord(value) &&
    typeof value.message_id === "number" &&
    Number.isSafeInteger(value.message_id) && value.message_id > 0 &&
    isRecord(value.chat) &&
    typeof value.chat.id === "number" &&
    Number.isSafeInteger(value.chat.id) && value.chat.id !== 0 &&
    (value.text === undefined ||
      (typeof value.text === "string" && value.text.length <= 4096)) &&
    (value.reply_to_message === undefined ||
      isTelegramReplyMessage(value.reply_to_message));
}

/**
 * @param {unknown} value Candidate value.
 * @return {boolean} Whether this is a valid Telegram update.
 */
export function isTelegramUpdate(value: unknown): value is TelegramUpdate {
  return isRecord(value) &&
    typeof value.update_id === "number" &&
    Number.isSafeInteger(value.update_id) && value.update_id >= 0 &&
    (value.message === undefined || isTelegramMessage(value.message));
}
