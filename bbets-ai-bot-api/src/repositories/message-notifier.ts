export interface MessageNotifier {
  readonly maxMessageLength: number;
  send(chatId: number, text: string): Promise<void>;
}
