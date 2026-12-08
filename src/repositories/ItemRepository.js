import { collection, doc, getDocs, setDoc, deleteDoc, onSnapshot, query, orderBy } from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'

// Adapter: Firestore timestamps/documents become plain domain objects and back.
export const ItemAdapter = {
  fromDocument(snapshot) { const data=snapshot.data(); return { id:snapshot.id, ...data, createdAt:data.createdAt?.toMillis?.() ?? data.createdAt ?? Date.now() } },
  toDocument(item) { const {id,...data}=item; return data },
}
export class ItemRepository {
  constructor(storage=globalThis.localStorage) { this.storage=storage }
  keyFor(fridgeId='demo') { return `fridge-rescue-items-${fridgeId}` }
  async list(fridgeId='demo') {
    if (firebaseEnabled) { const snap=await getDocs(query(collection(db,'fridges',fridgeId,'items'),orderBy('expiryDate'))); return snap.docs.map(ItemAdapter.fromDocument) }
    return JSON.parse(this.storage.getItem(this.keyFor(fridgeId))||'[]')
  }
  async save(item,fridgeId='demo') {
    if (firebaseEnabled) { await setDoc(doc(db,'fridges',fridgeId,'items',item.id),ItemAdapter.toDocument(item)); return item }
    const items=await this.list(fridgeId); const i=items.findIndex(x=>x.id===item.id); if(i<0) items.unshift(item); else items[i]=item; this.storage.setItem(this.keyFor(fridgeId),JSON.stringify(items)); return item
  }
  async remove(id,fridgeId='demo') {
    if(firebaseEnabled) { await deleteDoc(doc(db,'fridges',fridgeId,'items',id)); return }
    this.storage.setItem(this.keyFor(fridgeId),JSON.stringify((await this.list(fridgeId)).filter(x=>x.id!==id)))
  }
  watch(fridgeId,onItems,onError) {
    if(!firebaseEnabled) return () => {}
    return onSnapshot(query(collection(db,'fridges',fridgeId,'items'),orderBy('expiryDate')),snap=>onItems(snap.docs.map(ItemAdapter.fromDocument)),onError)
  }
}
