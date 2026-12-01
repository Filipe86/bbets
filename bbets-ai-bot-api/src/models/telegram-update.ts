import type {TelegramMessage} from "./telegram-message";

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage | undefined;
}
