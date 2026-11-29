export interface TelegramMessage {
  message_id: number;
  chat: {
    id: number;
  };
  text?: string;
}
