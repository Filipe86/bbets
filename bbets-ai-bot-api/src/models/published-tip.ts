import type {FieldValue} from "firebase-admin/firestore";

export interface PublishedTip {
  content: string;
  telegramUpdateId: number;
  sourceChatId: number;
  sourceMessageId: number;
  channelId: number;
  publishedAt: FieldValue;
}
