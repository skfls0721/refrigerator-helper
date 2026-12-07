import { collection, doc, getDoc, setDoc, getDocs, deleteDoc, serverTimestamp } from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'
export class FridgeRepository {
  async ensureForUser(user) {
    if(!firebaseEnabled)return {id:'demo',name:'우리집 냉장고'}
    const userRef=doc(db,'users',user.uid), userSnap=await getDoc(userRef)
    if(userSnap.exists()&&userSnap.data().fridgeId){const id=userSnap.data().fridgeId;const f=await getDoc(doc(db,'fridges',id));return {id,name:f.data()?.name||'우리집 냉장고'}}
    const id=user.uid, name='우리집 냉장고'
    await setDoc(doc(db,'fridges',id),{name,ownerId:user.uid,createdAt:serverTimestamp()})
    await setDoc(doc(db,'fridges',id,'members',user.uid),{displayName:user.displayName||'사용자',role:'owner',joinedAt:serverTimestamp()})
    await setDoc(userRef,{displayName:user.displayName||'사용자',fridgeId:id,createdAt:serverTimestamp()})
    return {id,name}
  }
  async createInviteCode(fridgeId,user){const code=Math.random().toString(36).slice(2,8).toUpperCase();if(firebaseEnabled)await setDoc(doc(db,'inviteCodes',code),{fridgeId,createdBy:user.uid,createdAt:serverTimestamp()});else localStorage.setItem('fridge-rescue-invite-'+code,fridgeId);return code}
  async joinWithCode(user,code){if(!firebaseEnabled){const id=localStorage.getItem('fridge-rescue-invite-'+code);if(!id)throw new Error('초대 코드를 확인해 주세요.');return {id,name:'함께하는 냉장고'}}const invite=await getDoc(doc(db,'inviteCodes',code));if(!invite.exists())throw new Error('초대 코드를 확인해 주세요.');const id=invite.data().fridgeId;await setDoc(doc(db,'fridges',id,'members',user.uid),{displayName:user.displayName||'사용자',role:'member',code,joinedAt:serverTimestamp()});await setDoc(doc(db,'users',user.uid),{displayName:user.displayName||'사용자',fridgeId:id},{merge:true});const fridge=await getDoc(doc(db,'fridges',id));return {id,name:fridge.data()?.name||'함께하는 냉장고'}}
  async removeMember(uid,fridgeId){if(firebaseEnabled)await deleteDoc(doc(db,'fridges',fridgeId,'members',uid))}
  async members(fridgeId){if(!firebaseEnabled)return [{uid:'demo',name:'민지',role:'owner'},{uid:'member',name:'준호',role:'member'}];const snap=await getDocs(collection(db,'fridges',fridgeId,'members'));return snap.docs.map(d=>({uid:d.id,...d.data(),name:d.data().displayName}))}
  async activityList(fridgeId){if(!firebaseEnabled)return JSON.parse(localStorage.getItem('fridge-rescue-activities')||'[]');const snap=await getDocs(collection(db,'fridges',fridgeId,'activity'));return snap.docs.map(d=>({id:d.id,...d.data()}))}
  async shoppingList(fridgeId){if(!firebaseEnabled)return JSON.parse(localStorage.getItem('fridge-rescue-shopping')||'[]');const snap=await getDocs(collection(db,'fridges',fridgeId,'shopping'));return snap.docs.map(d=>({id:d.id,...d.data()}))}
  async saveShopping(item,fridgeId){if(!firebaseEnabled){localStorage.setItem('fridge-rescue-shopping',JSON.stringify(item));return}await setDoc(doc(db,'fridges',fridgeId,'shopping',item.id),item)}
  async removeShopping(id,fridgeId){if(firebaseEnabled)await deleteDoc(doc(db,'fridges',fridgeId,'shopping',id))}
  async removeCompletedShopping(items,fridgeId){for(const item of items)await this.removeShopping(item.id,fridgeId)}
}
