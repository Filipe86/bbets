import type {TelegramChat} from "./telegram-chat";
import type {TelegramReplyMessage} from "./telegram-reply-message";

export type {TelegramChat} from "./telegram-chat";
export type {TelegramReplyMessage} from "./telegram-reply-message";

export interface TelegramMessage {
  message_id: number;
  chat: TelegramChat;
  text?: string | undefined;
  reply_to_message?: TelegramReplyMessage | undefined;
}
