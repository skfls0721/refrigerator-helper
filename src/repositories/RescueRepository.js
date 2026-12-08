import { collection, doc, getDocs, setDoc, updateDoc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'
export class RescueRepository {
 key(fridgeId){return`fridge-rescue-requests-${fridgeId}`}
 async list(fridgeId){if(!firebaseEnabled)return JSON.parse(localStorage.getItem(this.key(fridgeId))||'[]');const snap=await getDocs(collection(db,'fridges',fridgeId,'rescues'));return snap.docs.map(d=>({id:d.id,...d.data()}))}
 async save(request,fridgeId){if(!firebaseEnabled){const key=this.key(fridgeId),all=JSON.parse(localStorage.getItem(key)||'[]'),existing=all.find(x=>x.itemId===request.itemId);if(existing?.status==='pending')throw new Error('이미 진행 중인 구조 요청이 있어요.');localStorage.setItem(key,JSON.stringify([request,...all.filter(x=>x.itemId!==request.itemId)]));return}const ref=doc(db,'fridges',fridgeId,'rescues',request.itemId);await runTransaction(db,async tx=>{const current=await tx.get(ref);if(current.exists()&&current.data().status==='pending')throw new Error('이미 진행 중인 구조 요청이 있어요.');tx.set(ref,{...request,id:request.itemId,createdAt:serverTimestamp()})})}
 async update(request,fridgeId){if(firebaseEnabled)await updateDoc(doc(db,'fridges',fridgeId,'rescues',request.itemId),{status:request.status})}
}
