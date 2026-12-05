import type {PublishedTip} from "../models/published-tip";

export interface TipRepository {
  publish(tip: PublishedTip): Promise<void>;
}
