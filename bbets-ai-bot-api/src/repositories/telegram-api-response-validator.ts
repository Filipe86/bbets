import type {TelegramApiResponse} from "../models/telegram-api-response";

/**
 * @param {unknown} value Candidate Telegram API response.
 * @return {boolean} Whether the response has a boolean ok field.
 */
export function isTelegramApiResponse(
  value: unknown
): value is TelegramApiResponse {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    "ok" in value && typeof value.ok === "boolean";
}
