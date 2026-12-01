export interface TelegramReplyMessage {
  text?: string | undefined;
  caption?: string | undefined;
}

export interface TelegramChat {
  id: number;
}

export interface TelegramMessage {
  message_id: number;
  chat: TelegramChat;
  text?: string | undefined;
  reply_to_message?: TelegramReplyMessage | undefined;
}
