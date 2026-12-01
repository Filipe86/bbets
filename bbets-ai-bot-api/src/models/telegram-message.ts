export interface TelegramReplyMessage {
  text?: string;
  caption?: string;
}

export interface TelegramMessage {
  message_id: number;
  chat: {
    id: number;
  };
  text?: string;
  reply_to_message?: TelegramReplyMessage;
}
