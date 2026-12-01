export interface TelegramSendMessageRequest {
  chat_id: number;
  text: string;
}

export interface TelegramApiResponse {
  ok: boolean;
}

/**
 * @param {unknown} value Candidate Telegram Bot API response.
 * @return {boolean} Whether the response has a boolean ok field.
 */
export function isTelegramApiResponse(
  value: unknown
): value is TelegramApiResponse {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    "ok" in value && typeof value.ok === "boolean";
}
