import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'

export class ActivityRepository {
  async add(entry, fridgeId) {
    if (!firebaseEnabled) return null
    return addDoc(collection(db, 'fridges', fridgeId, 'activity'), {
      type: entry.type,
      actorId: entry.actorId,
      itemId: entry.itemId,
      itemName: entry.itemName,
      at: serverTimestamp(),
    })
  }
}

export const activityRepository = new ActivityRepository()
