import { collection, doc, getDocs, setDoc, serverTimestamp, writeBatch, onSnapshot } from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'
export class RescueRepository {
 key(fridgeId){return`fridge-rescue-requests-${fridgeId}`}
 async list(fridgeId){if(!firebaseEnabled)return JSON.parse(localStorage.getItem(this.key(fridgeId))||'[]');const snap=await getDocs(collection(db,'fridges',fridgeId,'rescues'));return snap.docs.map(d=>({id:d.id,...d.data()}))}
 watch(fridgeId,onRequests,onError){if(!firebaseEnabled)return()=>{};return onSnapshot(collection(db,'fridges',fridgeId,'rescues'),snap=>onRequests(snap.docs.map(d=>({id:d.id,...d.data()}))),onError)}
 async save(request,fridgeId,{completeItem=false,item:completedItem=null}={}){
  const key=this.key(fridgeId)
  if(!firebaseEnabled){const all=JSON.parse(localStorage.getItem(key)||'[]'),existing=all.find(x=>x.itemId===request.itemId);if(existing?.status==='pending')throw new Error('이미 진행 중인 구조 요청이 있어요.');localStorage.setItem(key,JSON.stringify([request,...all.filter(x=>x.itemId!==request.itemId)]));if(completeItem&&completedItem){const itemKey=`fridge-rescue-items-${fridgeId}`,items=JSON.parse(localStorage.getItem(itemKey)||'[]');localStorage.setItem(itemKey,JSON.stringify(items.map(item=>item.id===request.itemId?{...item,status:'구조',closedAt:Date.now()}:item)))}return}
  const ref=doc(db,'fridges',fridgeId,'rescues',request.itemId),itemRef=doc(db,'fridges',fridgeId,'items',request.itemId)
  const {saving,...savedRequest}=request
  const data={...savedRequest,id:request.itemId,createdAt:serverTimestamp()}
  if(completeItem){const batch=writeBatch(db);batch.set(ref,data);batch.update(itemRef,{status:'구조',closedAt:Date.now()});await batch.commit();return}
  // Rules validate current status and membership atomically, so a direct write
  // avoids the extra read round trip of a transaction while still rejecting duplicates.
  await setDoc(ref,data)
 }
 async resolve(request,approved,fridgeId,item=null,resolverId=null){
  const status=approved?'approved':'rejected',key=this.key(fridgeId)
  if(!firebaseEnabled){const rows=JSON.parse(localStorage.getItem(key)||'[]').map(row=>row.itemId===request.itemId?{...row,status,...(approved&&resolverId?{resolvedBy:resolverId}:{})}:row);localStorage.setItem(key,JSON.stringify(rows));if(approved&&item){const itemKey=`fridge-rescue-items-${fridgeId}`,items=JSON.parse(localStorage.getItem(itemKey)||'[]');localStorage.setItem(itemKey,JSON.stringify(items.map(row=>row.id===request.itemId?{...row,status:'구조',closedAt:Date.now()}:row)))}return}
  const batch=writeBatch(db),rescueRef=doc(db,'fridges',fridgeId,'rescues',request.itemId)
  batch.update(rescueRef,{status,...(approved&&resolverId?{resolvedBy:resolverId}:{})})
  // Recover legacy partial writes where the item was already closed as rescued
  // but the request remained pending. Only finalize the request in that case.
  if(approved&&item?.status!=='구조')batch.update(doc(db,'fridges',fridgeId,'items',request.itemId),{status:'구조',closedAt:Date.now()})
  await batch.commit()
 }
}
