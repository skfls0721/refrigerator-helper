import { collection, doc, getDocs, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'
export class RescueRepository {
 async list(fridgeId){if(!firebaseEnabled)return JSON.parse(localStorage.getItem('fridge-rescue-requests')||'[]');const snap=await getDocs(collection(db,'fridges',fridgeId,'rescues'));return snap.docs.map(d=>({id:d.id,...d.data()}))}
 async save(request,fridgeId){if(!firebaseEnabled){localStorage.setItem('fridge-rescue-requests',JSON.stringify(request));return}await setDoc(doc(db,'fridges',fridgeId,'rescues',request.id),{...request,createdAt:serverTimestamp()})}
 async update(request,fridgeId){if(firebaseEnabled)await updateDoc(doc(db,'fridges',fridgeId,'rescues',request.id),{status:request.status})}
}
