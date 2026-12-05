import {FieldValue, getFirestore} from "firebase-admin/firestore";
import type {PublishedTip} from "../models/published-tip";
import type {TipRepository} from "./tip-repository";

/**
 * Stores published tips in Firestore.
 */
export class FirestoreTipRepository implements TipRepository {
  /**
   * @param {Function} getFirestoreInstance Firestore instance factory.
   */
  constructor(
    private readonly getFirestoreInstance: typeof getFirestore = getFirestore
  ) {}

  /**
   * @param {PublishedTip} tip Tip to persist.
   * @return {Promise<void>} Resolves after persistence.
   */
  async publish(tip: PublishedTip): Promise<void> {
    await this.getFirestoreInstance().collection("tips").add({
      ...tip,
      publishedAt: FieldValue.serverTimestamp(),
    });
  }
}
