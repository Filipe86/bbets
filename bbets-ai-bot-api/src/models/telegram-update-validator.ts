import type {TelegramMessage} from "./telegram-message";
import type {TelegramUpdate} from "./telegram-update";

/**
 * @param {unknown} value Candidate value.
 * @return {boolean} Whether the value is a non-array object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value Candidate value.
 * @return {boolean} Whether required Telegram message fields exist.
 */
function isTelegramMessage(value: unknown): value is TelegramMessage {
  return isRecord(value) &&
    Number.isSafeInteger(value.message_id) &&
    isRecord(value.chat) &&
    Number.isSafeInteger(value.chat.id) &&
    (value.text === undefined || typeof value.text === "string");
}

/**
 * @param {unknown} value Candidate value.
 * @return {boolean} Whether this is a valid Telegram update.
 */
export function isTelegramUpdate(value: unknown): value is TelegramUpdate {
  return isRecord(value) &&
    Number.isSafeInteger(value.update_id) &&
    (value.message === undefined || isTelegramMessage(value.message));
}
