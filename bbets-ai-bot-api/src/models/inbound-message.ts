export interface InboundMessage {
  updateId: number;
  messageId: number;
  chatId: number;
  text?: string;
  replyText?: string;
  replyCaption?: string;
}
