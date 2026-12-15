import {
  collection, collectionGroup, doc, getDoc, getDocs, onSnapshot, query,
  setDoc, updateDoc, deleteDoc, writeBatch, where, serverTimestamp,
} from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'
import { normalizeInviteCode, validateFridgeName } from '../domain/fridge'
import { createId, secureRandomBytes } from '../domain/id'

const localRead = (key, fallback=[]) => JSON.parse(localStorage.getItem(key)||JSON.stringify(fallback))
const localKey = (name,fid) => `fridge-rescue-${name}-${fid}`
const inviteLookupCache = new Map()

async function membershipRows(rows) {
  return Promise.all(rows.map(async row=>{
    const membership={fid:row.ref.parent.parent.id,...row.data()}
    if(membership.fridgeName)return membership
    const fridge=await getDoc(doc(db,'fridges',membership.fid))
    return {...membership,fridgeName:fridge.exists()?fridge.data().name:'함께하는 냉장고'}
  }))
}

export class FridgeRepository {
  async lookupInviteCode(code) {
    const normalized=normalizeInviteCode(code)
    if(!firebaseEnabled){const invite=localRead(`fridge-rescue-invite-${normalized}`,null);if(!invite)throw new Error('초대 코드를 확인해 주세요.');return{code:normalized,...invite}}
    const cached=inviteLookupCache.get(normalized)
    if(cached&&cached.expiresAt>Date.now())return cached.promise
    const promise=getDoc(doc(db,'inviteCodes',normalized)).then(snap=>{if(!snap.exists())throw new Error('초대 코드를 확인해 주세요.');return{code:normalized,...snap.data()}})
    inviteLookupCache.set(normalized,{promise,expiresAt:Date.now()+15000})
    promise.catch(()=>{if(inviteLookupCache.get(normalized)?.promise===promise)inviteLookupCache.delete(normalized)})
    return promise
  }
  prefetchInviteCode(code){return this.lookupInviteCode(code)}
  async ensureUserProfile(user) {
    if (firebaseEnabled) await setDoc(doc(db,'users',user.uid),{displayName:user.displayName||'사용자'},{merge:true})
  }
  async findMemberships(uid) {
    if (!firebaseEnabled) {
      const stored=localRead('fridge-rescue-demo-memberships',null)
      if(stored)return stored.filter(row=>row.uid===uid)
      return localStorage.getItem('fridge-rescue-demo-member') === 'left' ? []
        : [{fid:'demo',uid,displayName:localStorage.getItem('fridge-rescue-user-name')||'나',fridgeName:localRead('fridge-rescue-fridge',{id:'demo',name:'우리집 냉장고'}).name,role:'owner',joinedAt:0}]
    }
    const snap=await getDocs(query(collectionGroup(db,'members'),where('uid','==',uid)))
    return membershipRows(snap.docs)
  }
  async findJoinRequests(uid) {
    if (!firebaseEnabled) {
      const stored=localRead('fridge-rescue-demo-join-requests',null)
      return stored?stored.filter(row=>row.uid===uid):[localRead('fridge-rescue-demo-request',null)].filter(Boolean)
    }
    const snap=await getDocs(query(collectionGroup(db,'joinRequests'),where('uid','==',uid)))
    return snap.docs.map(request=>({fid:request.ref.parent.parent.id,...request.data()}))
  }
  watchMemberships(uid,onMembership,onError) {
    if (!firebaseEnabled) return () => {}
    const q=query(collectionGroup(db,'members'),where('uid','==',uid))
    // membershipRows may perform extra reads for older documents without a
    // fridgeName. Ignore a slow result if a newer snapshot arrived meanwhile.
    let latestSnapshot=0
    return onSnapshot(q,snap=>{
      const version=++latestSnapshot
      membershipRows(snap.docs)
        .then(rows=>{if(version===latestSnapshot)onMembership(rows)})
        .catch(error=>{if(version===latestSnapshot)onError(error)})
    },onError)
  }
  watchJoinRequests(uid,onRequests,onError) {
    if (!firebaseEnabled) return () => {}
    const q=query(collectionGroup(db,'joinRequests'),where('uid','==',uid))
    return onSnapshot(q,snap=>onRequests(snap.docs.map(row=>({fid:row.ref.parent.parent.id,...row.data()}))),onError)
  }
  async createFridge(user,name) {
    name=validateFridgeName(name)
    const id=createId()
    if (!firebaseEnabled) {
      const fridge={id,name}
      const fridges=localRead('fridge-rescue-demo-fridges',{})
      fridges[id]=fridge;localStorage.setItem('fridge-rescue-demo-fridges',JSON.stringify(fridges))
      const membership={fid:id,uid:user.uid,displayName:user.displayName||'사용자',role:'owner',fridgeName:name,joinedAt:Date.now()}
      const memberships=localRead('fridge-rescue-demo-memberships',[]);memberships.push(membership);localStorage.setItem('fridge-rescue-demo-memberships',JSON.stringify(memberships))
      localStorage.setItem(localKey('members',id),JSON.stringify([{uid:user.uid,name:user.displayName||'사용자',displayName:user.displayName||'사용자',role:'owner'}]))
      return membership
    }
    const batch=writeBatch(db), fridgeRef=doc(db,'fridges',id)
    batch.set(fridgeRef,{name,ownerId:user.uid,createdAt:serverTimestamp()})
    batch.set(doc(fridgeRef,'members',user.uid),{uid:user.uid,displayName:user.displayName||'사용자',fridgeName:name,role:'owner',joinedAt:serverTimestamp()})
    batch.set(doc(db,'users',user.uid),{displayName:user.displayName||'사용자'},{merge:true})
    await batch.commit()
    return {fid:id,uid:user.uid,displayName:user.displayName||'사용자',role:'owner',fridgeName:name}
  }
  async renameFridge(fridgeId,name) {
    if(firebaseEnabled) await updateDoc(doc(db,'fridges',fridgeId),{name})
    else {const fridges=localRead('fridge-rescue-demo-fridges',{});fridges[fridgeId]={...(fridges[fridgeId]||{}),id:fridgeId,name};localStorage.setItem('fridge-rescue-demo-fridges',JSON.stringify(fridges))}
  }
  async deleteFridge(fridgeId) {
    const subcollections=['members','joinRequests','items','rescues','shopping','activity']
    if(!firebaseEnabled){
      for(const name of subcollections)localStorage.removeItem(localKey(name,fridgeId))
      const fridges=localRead('fridge-rescue-demo-fridges',{});delete fridges[fridgeId];localStorage.setItem('fridge-rescue-demo-fridges',JSON.stringify(fridges))
      const memberships=localRead('fridge-rescue-demo-memberships',[]).filter(row=>row.fid!==fridgeId)
      localStorage.setItem('fridge-rescue-demo-memberships',JSON.stringify(memberships))
      const code=localStorage.getItem(`fridge-rescue-current-invite-${fridgeId}`)
      if(code)localStorage.removeItem(`fridge-rescue-invite-${code}`)
      localStorage.removeItem(`fridge-rescue-current-invite-${fridgeId}`)
      return
    }
    const fridgeRef=doc(db,'fridges',fridgeId)
    // Fetch the root metadata and all child collections concurrently. The
    // previous serial root read added a full network round-trip before the
    // collection reads could even start.
    const [fridge,...snapshots]=await Promise.all([
      getDoc(fridgeRef),
      ...subcollections.map(name=>getDocs(collection(db,'fridges',fridgeId,name))),
    ])
    if(!fridge.exists())throw new Error('이미 삭제된 냉장고예요.')
    const inviteCode=fridge.data().inviteCode
    const documentCount=snapshots.reduce((total,snapshot)=>total+snapshot.size,0)+(inviteCode?1:0)+1
    // Firestore batches are limited to 500 writes. Refuse before changing
    // anything rather than leaving a partially deleted fridge behind.
    if(documentCount>500)throw new Error('냉장고 데이터가 많아 한 번에 삭제할 수 없어요. 고객 지원에 문의해 주세요.')
    const batch=writeBatch(db)
    for(const snapshot of snapshots)for(const child of snapshot.docs)batch.delete(child.ref)
    if(inviteCode)batch.delete(doc(db,'inviteCodes',inviteCode))
    batch.delete(fridgeRef)
    await batch.commit()
  }
  async createInviteCode(fridgeId,fridgeName,user) {
    const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    const bytes=secureRandomBytes(6)
    const code=[...bytes].map(b=>chars[b%chars.length]).join('')
    if(firebaseEnabled){const fridgeRef=doc(db,'fridges',fridgeId),fridge=await getDoc(fridgeRef),batch=writeBatch(db),oldCode=fridge.data()?.inviteCode;batch.set(doc(db,'inviteCodes',code),{fridgeId,fridgeName,createdBy:user.uid,createdAt:serverTimestamp()});batch.update(fridgeRef,{inviteCode:code});if(oldCode&&oldCode!==code)batch.delete(doc(db,'inviteCodes',oldCode));await batch.commit()}
    else{const oldCode=localStorage.getItem(`fridge-rescue-current-invite-${fridgeId}`);if(oldCode)localStorage.removeItem(`fridge-rescue-invite-${oldCode}`);localStorage.setItem(`fridge-rescue-invite-${code}`,JSON.stringify({fridgeId,fridgeName}));localStorage.setItem(`fridge-rescue-current-invite-${fridgeId}`,code)}
    return code
  }
  async submitJoinRequest(user,code,knownInvite=null) {
    const normalized=normalizeInviteCode(code)
    if(!firebaseEnabled){
      const invite=localRead(`fridge-rescue-invite-${normalized}`,null)
      if(!invite) throw new Error('초대 코드를 확인해 주세요.')
      const memberships=localRead('fridge-rescue-demo-memberships',[])
      if(!memberships.length&&localStorage.getItem('fridge-rescue-demo-member')!=='left')memberships.push({fid:'demo',uid:localStorage.getItem('fridge-rescue-user-id')||'demo-user',fridgeName:localRead('fridge-rescue-fridge',{id:'demo',name:'우리집 냉장고'}).name,role:'owner',joinedAt:0})
      if(memberships.some(row=>row.uid===user.uid&&row.fid===invite.fridgeId))throw new Error('이미 이 냉장고의 구성원이에요.')
      const requests=localRead('fridge-rescue-demo-join-requests',[])
      if(requests.some(row=>row.uid===user.uid&&row.fid===invite.fridgeId&&row.status==='pending'))throw new Error('이미 이 냉장고에 가입 신청을 보냈어요.')
      const request={uid:user.uid,displayName:user.displayName,code:normalized,status:'pending',requestedAt:Date.now(),fridgeName:invite.fridgeName,...invite,fid:invite.fridgeId}
      requests.unshift(request);localStorage.setItem('fridge-rescue-demo-join-requests',JSON.stringify(requests));localStorage.setItem(localKey('owner-requests',invite.fridgeId),JSON.stringify([request,...localRead(localKey('owner-requests',invite.fridgeId),[])]));return request
    }
    const invite=knownInvite?.code===normalized?knownInvite:await this.lookupInviteCode(normalized)
    const requestRef=doc(db,'fridges',invite.fridgeId,'joinRequests',user.uid)
    // A prospective member cannot read their members/{uid} document before
    // approval. Let the joinRequests create rule reject existing members.
    const request={uid:user.uid,displayName:user.displayName||'사용자',code:normalized,fridgeName:invite.fridgeName,status:'pending',requestedAt:serverTimestamp()}
    // The rules reject duplicate pending requests. Avoid an extra serial read
    // on the normal path; only inspect the document after a permission error
    // so duplicate submissions still get a useful message.
    try { await setDoc(requestRef,request);inviteLookupCache.delete(normalized) }
    catch(error) {
      if(error?.code==='permission-denied') {
        const existing=await getDoc(requestRef)
        if(existing.exists()&&existing.data().status==='pending') throw new Error('이미 가입 신청을 보냈어요.')
      }
      throw error
    }
    return {fid:invite.fridgeId,fridgeName:invite.fridgeName,...request,requestedAt:Date.now()}
  }
  async cancelJoinRequest(request) {
    if(firebaseEnabled) await deleteDoc(doc(db,'fridges',request.fid,'joinRequests',request.uid))
    else {localStorage.setItem('fridge-rescue-demo-join-requests',JSON.stringify(localRead('fridge-rescue-demo-join-requests',[]).filter(row=>row.fid!==request.fid||row.uid!==request.uid)));localStorage.setItem(localKey('owner-requests',request.fid),JSON.stringify(localRead(localKey('owner-requests',request.fid),[]).filter(row=>row.uid!==request.uid)))}
  }
  async pendingJoinRequests(fridgeId) {
    if(!firebaseEnabled) return localRead(localKey('owner-requests',fridgeId),[]).filter(r=>r.status==='pending')
    const snap=await getDocs(query(collection(db,'fridges',fridgeId,'joinRequests'),where('status','==','pending')))
    return snap.docs.map(d=>({fid:fridgeId,...d.data()}))
  }
  watchPendingJoinRequests(fridgeId,onRequests,onError) {
    if(!firebaseEnabled) return () => {}
    const q=query(collection(db,'fridges',fridgeId,'joinRequests'),where('status','==','pending'))
    return onSnapshot(q,snap=>onRequests(snap.docs.map(d=>({fid:fridgeId,...d.data()}))),onError)
  }
  async approveJoinRequest(request) {
    if(!firebaseEnabled){const members=localRead(localKey('members',request.fid),[]);if(!members.some(member=>member.uid===request.uid))members.push({uid:request.uid,displayName:request.displayName,name:request.displayName,role:'member'});localStorage.setItem(localKey('members',request.fid),JSON.stringify(members));const memberships=localRead('fridge-rescue-demo-memberships',[]);if(!memberships.some(row=>row.uid===request.uid&&row.fid===request.fid))memberships.push({fid:request.fid,uid:request.uid,displayName:request.displayName,fridgeName:request.fridgeName||'함께하는 냉장고',role:'member',joinedAt:Date.now()});localStorage.setItem('fridge-rescue-demo-memberships',JSON.stringify(memberships));localStorage.setItem('fridge-rescue-demo-join-requests',JSON.stringify(localRead('fridge-rescue-demo-join-requests',[]).filter(row=>row.uid!==request.uid||row.fid!==request.fid)));localStorage.setItem(localKey('owner-requests',request.fid),JSON.stringify(localRead(localKey('owner-requests',request.fid),[]).filter(row=>row.uid!==request.uid)));return}
    const batch=writeBatch(db)
    batch.set(doc(db,'fridges',request.fid,'members',request.uid),{uid:request.uid,displayName:request.displayName,fridgeName:request.fridgeName||'함께하는 냉장고',role:'member',joinedAt:serverTimestamp()})
    batch.delete(doc(db,'fridges',request.fid,'joinRequests',request.uid))
    await batch.commit()
  }
  async rejectJoinRequest(request) {
    if(firebaseEnabled) await updateDoc(doc(db,'fridges',request.fid,'joinRequests',request.uid),{status:'rejected'})
    else {const update=row=>row.uid===request.uid&&row.fid===request.fid?{...row,status:'rejected'}:row;localStorage.setItem(localKey('owner-requests',request.fid),JSON.stringify(localRead(localKey('owner-requests',request.fid),[]).map(update)));localStorage.setItem('fridge-rescue-demo-join-requests',JSON.stringify(localRead('fridge-rescue-demo-join-requests',[]).map(update)))}
  }
  async removeMember(uid,fridgeId) {
    if(firebaseEnabled) await deleteDoc(doc(db,'fridges',fridgeId,'members',uid))
    else localStorage.setItem(localKey('members',fridgeId),JSON.stringify(localRead(localKey('members',fridgeId),[]).filter(member=>member.uid!==uid)))
  }
  async leaveFridge(uid,fridgeId,role) {
    if(role==='owner') throw new Error('냉장고 주인은 탈퇴할 수 없어요. 대원을 내보낸 뒤 다시 시도해 주세요.')
    if(firebaseEnabled) await deleteDoc(doc(db,'fridges',fridgeId,'members',uid))
    else {localStorage.setItem('fridge-rescue-demo-memberships',JSON.stringify(localRead('fridge-rescue-demo-memberships',[]).filter(row=>row.uid!==uid||row.fid!==fridgeId)));if(fridgeId==='demo')localStorage.setItem('fridge-rescue-demo-member','left')}
  }
  async members(fridgeId) {
    if(!firebaseEnabled) return localRead(localKey('members',fridgeId),fridgeId==='demo'?[{uid:localStorage.getItem('fridge-rescue-user-id')||'demo-user',name:localStorage.getItem('fridge-rescue-user-name')||'나',displayName:localStorage.getItem('fridge-rescue-user-name')||'나',role:'owner'},{uid:'member',name:'준호',displayName:'준호',role:'member'}]:[])
    const snap=await getDocs(collection(db,'fridges',fridgeId,'members'))
    return snap.docs.map(d=>({uid:d.id,...d.data(),name:d.data().displayName}))
  }
  async updateMemberDisplayNames(uid,displayName) {
    if(!firebaseEnabled)return
    const snap=await getDocs(query(collectionGroup(db,'members'),where('uid','==',uid)))
    if(snap.empty)return
    const batch=writeBatch(db)
    snap.docs.forEach(member=>batch.update(member.ref,{displayName}))
    await batch.commit()
  }
  watchMembers(fridgeId,onMembers,onError) {
    if(!firebaseEnabled)return()=>{}
    return onSnapshot(collection(db,'fridges',fridgeId,'members'),snap=>onMembers(snap.docs.map(d=>({uid:d.id,...d.data(),name:d.data().displayName}))),onError)
  }
  async activityList(fridgeId) {
    if(!firebaseEnabled)return localRead(localKey('activities',fridgeId),[])
    const snap=await getDocs(collection(db,'fridges',fridgeId,'activity'))
    return snap.docs.map(d=>({id:d.id,...d.data()}))
  }
  async shoppingList(fridgeId) {
    if(!firebaseEnabled)return localRead(localKey('shopping',fridgeId),[])
    const snap=await getDocs(collection(db,'fridges',fridgeId,'shopping'))
    return snap.docs.map(d=>({id:d.id,...d.data()}))
  }
  async saveShopping(item,fridgeId) {
    if(!firebaseEnabled){const key=localKey('shopping',fridgeId),list=localRead(key,[]),i=list.findIndex(x=>x.id===item.id);if(i<0)list.unshift(item);else list[i]=item;localStorage.setItem(key,JSON.stringify(list));return}
    await setDoc(doc(db,'fridges',fridgeId,'shopping',item.id),item)
  }
  async removeShopping(id,fridgeId) {
    if(firebaseEnabled)await deleteDoc(doc(db,'fridges',fridgeId,'shopping',id))
    else localStorage.setItem(localKey('shopping',fridgeId),JSON.stringify(localRead(localKey('shopping',fridgeId),[]).filter(x=>x.id!==id)))
  }
  async removeCompletedShopping(items,fridgeId) {
    if(!items.length)return
    if(firebaseEnabled){const batch=writeBatch(db);items.forEach(item=>batch.delete(doc(db,'fridges',fridgeId,'shopping',item.id)));await batch.commit();return}
    const removed=new Set(items.map(item=>item.id)),key=localKey('shopping',fridgeId)
    localStorage.setItem(key,JSON.stringify(localRead(key,[]).filter(item=>!removed.has(item.id))))
  }
}
