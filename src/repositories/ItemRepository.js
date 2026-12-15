import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteField, deleteDoc, onSnapshot, query, orderBy } from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'
import { ItemAdapter } from '../adapters/ItemAdapter'
export class ItemRepository {
  constructor(storage=globalThis.localStorage) { this.storage=storage }
  keyFor(fridgeId='demo') { return `fridge-rescue-items-${fridgeId}` }
  async list(fridgeId='demo') {
    if (firebaseEnabled) { const snap=await getDocs(query(collection(db,'fridges',fridgeId,'items'),orderBy('expiryDate'))); return snap.docs.map(ItemAdapter.fromDocument) }
    return JSON.parse(this.storage.getItem(this.keyFor(fridgeId))||'[]')
  }
  async save(item,fridgeId='demo') {
    if (firebaseEnabled) {
      const ref=doc(db,'fridges',fridgeId,'items',item.id),data=ItemAdapter.toDocument(item),existing=await getDoc(ref)
      if(!existing.exists()){await setDoc(ref,data);return item}
      const patch=Object.fromEntries(['name','qty','expiryDate','memo','status','zone'].filter(key=>Object.hasOwn(data,key)).map(key=>[key,data[key]]))
      if(Object.hasOwn(data,'closedAt'))patch.closedAt=data.closedAt
      else if(existing.data().closedAt!==undefined)patch.closedAt=deleteField()
      await updateDoc(ref,patch)
      return item
    }
    const items=await this.list(fridgeId); const i=items.findIndex(x=>x.id===item.id); if(i<0) items.unshift(item); else items[i]=item; this.storage.setItem(this.keyFor(fridgeId),JSON.stringify(items)); return item
  }
  async create(item,fridgeId='demo') {
    if(firebaseEnabled){await setDoc(doc(db,'fridges',fridgeId,'items',item.id),ItemAdapter.toDocument(item));return item}
    return this.save(item,fridgeId)
  }
  async update(item,fridgeId='demo',{clearClosedAt=false}={}) {
    if(firebaseEnabled){
      const data=ItemAdapter.toDocument(item)
      const patch=Object.fromEntries(['name','qty','expiryDate','memo','status','zone'].filter(key=>Object.hasOwn(data,key)).map(key=>[key,data[key]]))
      if(data.closedAt!==undefined)patch.closedAt=data.closedAt
      else if(clearClosedAt)patch.closedAt=deleteField()
      await updateDoc(doc(db,'fridges',fridgeId,'items',item.id),patch)
      return item
    }
    return this.save(item,fridgeId)
  }
  async remove(id,fridgeId='demo') {
    if(firebaseEnabled) { await deleteDoc(doc(db,'fridges',fridgeId,'items',id)); return }
    this.storage.setItem(this.keyFor(fridgeId),JSON.stringify((await this.list(fridgeId)).filter(x=>x.id!==id)))
  }
  watch(fridgeId,onItems,onError) {
    if(!firebaseEnabled) return () => {}
    return onSnapshot(query(collection(db,'fridges',fridgeId,'items'),orderBy('expiryDate')),{includeMetadataChanges:true},snap=>onItems(snap.docs.map(ItemAdapter.fromDocument),{fromCache:snap.metadata.fromCache}),onError)
  }
}
