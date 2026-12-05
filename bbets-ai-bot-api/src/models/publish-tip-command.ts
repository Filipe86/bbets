export interface PublishTipCommand {
  chatId: number;
  channelId: number;
  updateId: number;
  messageId: number;
  content: string;
}
