import {
  collection, collectionGroup, doc, getDoc, getDocs, onSnapshot, query,
  setDoc, updateDoc, deleteDoc, writeBatch, where, serverTimestamp,
} from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'
import { normalizeInviteCode, validateFridgeName } from '../domain/fridge'
import { chooseJoinRequest, chooseMembership } from '../domain/membership'

const localRead = (key, fallback=[]) => JSON.parse(localStorage.getItem(key)||JSON.stringify(fallback))

export class FridgeRepository {
  async ensureUserProfile(user) {
    if (firebaseEnabled) await setDoc(doc(db,'users',user.uid),{displayName:user.displayName||'사용자'},{merge:true})
  }
  async findMembership(uid) {
    if (!firebaseEnabled) return localStorage.getItem('fridge-rescue-demo-member') === 'left'
      ? null : {fid:'demo',uid,displayName:localStorage.getItem('fridge-rescue-user-name')||'나',role:'owner'}
    const snap=await getDocs(query(collectionGroup(db,'members'),where('uid','==',uid)))
    if (snap.empty) return null
    return chooseMembership(snap.docs.map(member=>({fid:member.ref.parent.parent.id,...member.data()})))
  }
  async findJoinRequest(uid) {
    if (!firebaseEnabled) return localRead('fridge-rescue-demo-request',null)
    const snap=await getDocs(query(collectionGroup(db,'joinRequests'),where('uid','==',uid)))
    if (snap.empty) return null
    return chooseJoinRequest(snap.docs.map(request=>({fid:request.ref.parent.parent.id,...request.data()})))
  }
  watchMembership(uid,onMembership,onError) {
    if (!firebaseEnabled) return () => {}
    const q=query(collectionGroup(db,'members'),where('uid','==',uid))
    return onSnapshot(q,snap=>{
      onMembership(chooseMembership(snap.docs.map(row=>({fid:row.ref.parent.parent.id,...row.data()}))))
    },onError)
  }
  watchJoinRequest(uid,onRequest,onError) {
    if (!firebaseEnabled) return () => {}
    const q=query(collectionGroup(db,'joinRequests'),where('uid','==',uid))
    return onSnapshot(q,snap=>{
      onRequest(chooseJoinRequest(snap.docs.map(row=>({fid:row.ref.parent.parent.id,...row.data()}))))
    },onError)
  }
  async createFridge(user,name) {
    name=validateFridgeName(name)
    const id=crypto.randomUUID()
    if (!firebaseEnabled) {
      const fridge={id,name}
      localStorage.setItem('fridge-rescue-fridge',JSON.stringify(fridge))
      localStorage.setItem('fridge-rescue-demo-member','owner')
      return {fid:id,uid:user.uid,displayName:user.displayName||'사용자',role:'owner',fridgeName:name}
    }
    const batch=writeBatch(db), fridgeRef=doc(db,'fridges',id)
    batch.set(fridgeRef,{name,ownerId:user.uid,createdAt:serverTimestamp()})
    batch.set(doc(fridgeRef,'members',user.uid),{uid:user.uid,displayName:user.displayName||'사용자',role:'owner',joinedAt:serverTimestamp()})
    batch.set(doc(db,'users',user.uid),{displayName:user.displayName||'사용자'},{merge:true})
    await batch.commit()
    return {fid:id,uid:user.uid,displayName:user.displayName||'사용자',role:'owner',fridgeName:name}
  }
  async createInviteCode(fridgeId,fridgeName,user) {
    const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    const bytes=crypto.getRandomValues(new Uint8Array(6))
    const code=[...bytes].map(b=>chars[b%chars.length]).join('')
    if(firebaseEnabled){const fridgeRef=doc(db,'fridges',fridgeId),fridge=await getDoc(fridgeRef),batch=writeBatch(db),oldCode=fridge.data()?.inviteCode;batch.set(doc(db,'inviteCodes',code),{fridgeId,fridgeName,createdBy:user.uid,createdAt:serverTimestamp()});batch.update(fridgeRef,{inviteCode:code});if(oldCode&&oldCode!==code)batch.delete(doc(db,'inviteCodes',oldCode));await batch.commit()}
    else{const oldCode=localStorage.getItem('fridge-rescue-current-invite');if(oldCode)localStorage.removeItem(`fridge-rescue-invite-${oldCode}`);localStorage.setItem(`fridge-rescue-invite-${code}`,JSON.stringify({fridgeId,fridgeName}));localStorage.setItem('fridge-rescue-current-invite',code)}
    return code
  }
  async submitJoinRequest(user,code) {
    const normalized=normalizeInviteCode(code)
    if(!firebaseEnabled){
      const invite=localRead(`fridge-rescue-invite-${normalized}`,null)
      if(!invite) throw new Error('초대 코드를 확인해 주세요.')
      const request={uid:user.uid,displayName:user.displayName,code:normalized,status:'pending',requestedAt:Date.now(),...invite}
      localStorage.setItem('fridge-rescue-demo-request',JSON.stringify(request));const ownerRequests=localRead('fridge-rescue-owner-requests',[]);ownerRequests.unshift(request);localStorage.setItem('fridge-rescue-owner-requests',JSON.stringify(ownerRequests));return request
    }
    const inviteSnap=await getDoc(doc(db,'inviteCodes',normalized))
    if(!inviteSnap.exists()) throw new Error('초대 코드를 확인해 주세요.')
    const invite=inviteSnap.data(), requestRef=doc(db,'fridges',invite.fridgeId,'joinRequests',user.uid)
    const existing=await getDoc(requestRef)
    if(existing.exists()&&existing.data().status==='pending') throw new Error('이미 가입 신청을 보냈어요.')
    const member=await getDoc(doc(db,'fridges',invite.fridgeId,'members',user.uid))
    if(member.exists()) throw new Error('이미 이 냉장고의 구성원이에요.')
    const request={uid:user.uid,displayName:user.displayName||'사용자',code:normalized,status:'pending',requestedAt:serverTimestamp()}
    await setDoc(requestRef,request)
    return {fid:invite.fridgeId,fridgeName:invite.fridgeName,...request,requestedAt:Date.now()}
  }
  async cancelJoinRequest(request) {
    if(firebaseEnabled) await deleteDoc(doc(db,'fridges',request.fid,'joinRequests',request.uid))
    else localStorage.removeItem('fridge-rescue-demo-request')
  }
  async pendingJoinRequests(fridgeId) {
    if(!firebaseEnabled) return localRead('fridge-rescue-owner-requests',[]).filter(r=>r.status==='pending')
    const snap=await getDocs(query(collection(db,'fridges',fridgeId,'joinRequests'),where('status','==','pending')))
    return snap.docs.map(d=>({fid:fridgeId,...d.data()}))
  }
  watchPendingJoinRequests(fridgeId,onRequests,onError) {
    if(!firebaseEnabled) return () => {}
    const q=query(collection(db,'fridges',fridgeId,'joinRequests'),where('status','==','pending'))
    return onSnapshot(q,snap=>onRequests(snap.docs.map(d=>({fid:fridgeId,...d.data()}))),onError)
  }
  async approveJoinRequest(request) {
    if(!firebaseEnabled){const members=localRead('fridge-rescue-demo-members',[]);if(!members.some(member=>member.uid===request.uid))members.push({uid:request.uid,displayName:request.displayName,name:request.displayName,role:'member'});localStorage.setItem('fridge-rescue-demo-members',JSON.stringify(members));localStorage.setItem('fridge-rescue-owner-requests',JSON.stringify(localRead('fridge-rescue-owner-requests',[]).filter(row=>row.uid!==request.uid)));return}
    const batch=writeBatch(db)
    batch.set(doc(db,'fridges',request.fid,'members',request.uid),{uid:request.uid,displayName:request.displayName,role:'member',joinedAt:serverTimestamp()})
    batch.delete(doc(db,'fridges',request.fid,'joinRequests',request.uid))
    await batch.commit()
  }
  async rejectJoinRequest(request) {
    if(firebaseEnabled) await updateDoc(doc(db,'fridges',request.fid,'joinRequests',request.uid),{status:'rejected'})
    else {const all=localRead('fridge-rescue-owner-requests',[]);localStorage.setItem('fridge-rescue-owner-requests',JSON.stringify(all.map(r=>r.uid===request.uid?{...r,status:'rejected'}:r)));localStorage.setItem('fridge-rescue-demo-request',JSON.stringify({...request,status:'rejected'}))}
  }
  async removeMember(uid,fridgeId) {
    if(firebaseEnabled) await deleteDoc(doc(db,'fridges',fridgeId,'members',uid))
    else localStorage.setItem('fridge-rescue-demo-members',JSON.stringify(localRead('fridge-rescue-demo-members',[]).filter(member=>member.uid!==uid)))
  }
  async leaveFridge(uid,fridgeId,role) {
    if(role==='owner') throw new Error('냉장고 주인은 탈퇴할 수 없어요. 대원을 내보낸 뒤 다시 시도해 주세요.')
    if(firebaseEnabled) await deleteDoc(doc(db,'fridges',fridgeId,'members',uid))
    else localStorage.setItem('fridge-rescue-demo-member','left')
  }
  async members(fridgeId) {
    if(!firebaseEnabled) return localRead('fridge-rescue-demo-members',[{uid:localStorage.getItem('fridge-rescue-user-id')||'demo-user',name:localStorage.getItem('fridge-rescue-user-name')||'나',displayName:localStorage.getItem('fridge-rescue-user-name')||'나',role:'owner'},{uid:'member',name:'준호',displayName:'준호',role:'member'}])
    const snap=await getDocs(collection(db,'fridges',fridgeId,'members'))
    return snap.docs.map(d=>({uid:d.id,...d.data(),name:d.data().displayName}))
  }
  async activityList(fridgeId) {
    if(!firebaseEnabled)return localRead('fridge-rescue-activities',[])
    const snap=await getDocs(collection(db,'fridges',fridgeId,'activity'))
    return snap.docs.map(d=>({id:d.id,...d.data()}))
  }
  async shoppingList(fridgeId) {
    if(!firebaseEnabled)return localRead('fridge-rescue-shopping',[])
    const snap=await getDocs(collection(db,'fridges',fridgeId,'shopping'))
    return snap.docs.map(d=>({id:d.id,...d.data()}))
  }
  async saveShopping(item,fridgeId) {
    if(!firebaseEnabled){const list=localRead('fridge-rescue-shopping',[]),i=list.findIndex(x=>x.id===item.id);if(i<0)list.unshift(item);else list[i]=item;localStorage.setItem('fridge-rescue-shopping',JSON.stringify(list));return}
    await setDoc(doc(db,'fridges',fridgeId,'shopping',item.id),item)
  }
  async removeShopping(id,fridgeId) {
    if(firebaseEnabled)await deleteDoc(doc(db,'fridges',fridgeId,'shopping',id))
    else localStorage.setItem('fridge-rescue-shopping',JSON.stringify(localRead('fridge-rescue-shopping',[]).filter(x=>x.id!==id)))
  }
  async removeCompletedShopping(items,fridgeId) { for(const item of items) await this.removeShopping(item.id,fridgeId) }
}
