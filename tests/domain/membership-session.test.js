import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const session=vi.hoisted(()=>({onUser:null,rowsByUid:{},requestsByUid:{},profileGates:{},calls:[],itemErrors:[],itemWatchers:[],itemCacheOnly:false}))

vi.mock('../../src/firebase',()=>({firebaseEnabled:true,demoEnabled:false}))
vi.mock('../../src/repositories/AuthRepository',()=>({authRepository:{
 subscribe:vi.fn(onUser=>{session.onUser=onUser;return vi.fn()}),
 logout:vi.fn(async()=>{}),
}}))
vi.mock('../../src/repositories/ActivityRepository',()=>({activityRepository:{add:vi.fn(async()=>{})}}))
vi.mock('../../src/services/FridgeService',()=>({fridgeService:{
 list:vi.fn(async()=>{session.calls.push('item-list');return[]}),
}}))
vi.mock('../../src/repositories/ItemRepository',()=>({ItemRepository:class {
 watch=vi.fn((fid,onItems,onError)=>{session.calls.push('item-watch');session.itemErrors.push({fid,onError});session.itemWatchers.push(onItems);onItems([],{fromCache:session.itemCacheOnly});return vi.fn()})
}}))
vi.mock('../../src/repositories/FridgeRepository',()=>({FridgeRepository:class {
 ensureUserProfile=vi.fn(async user=>session.profileGates?.[user.uid]?.promise)
 findMemberships=vi.fn(async uid=>session.rowsByUid[uid]||[])
 findJoinRequests=vi.fn(async uid=>session.requestsByUid[uid]||[])
 watchMemberships=vi.fn(()=>vi.fn())
 watchJoinRequests=vi.fn(()=>vi.fn())
 members=vi.fn(async()=>{session.calls.push('members-read');return[]})
 watchMembers=vi.fn((_fid,onRows)=>{session.calls.push('members-watch');onRows([]);return vi.fn()})
 watchPendingJoinRequests=vi.fn((_fid,onRows)=>{session.calls.push('join-watch');onRows([]);return vi.fn()})
 shoppingList=vi.fn(async()=>{session.calls.push('shopping-read');return[]})
 activityList=vi.fn(async()=>{session.calls.push('activity-read');return[]})
}}))
vi.mock('../../src/repositories/RescueRepository',()=>({RescueRepository:class {
 list=vi.fn(async()=>[])
 watch=vi.fn(()=>vi.fn())
}}))
vi.mock('../../src/domain/events',()=>({fridgeEvents:{subscribe:vi.fn(()=>vi.fn())}}))

describe('로그인 세션별 냉장고 소속 복원',()=>{
 beforeEach(()=>{
  localStorage.clear()
  sessionStorage.clear()
  session.onUser=null;session.rowsByUid={};session.requestsByUid={};session.profileGates={};session.calls=[];session.itemErrors=[];session.itemWatchers=[];session.itemCacheOnly=false
  setActivePinia(createPinia())
  vi.resetModules()
 })

 it('로그아웃·다른 계정 로그인 뒤 원래 계정의 여러 냉장고와 마지막 선택을 복원한다',async()=>{
  const aliceMemberships=['fridge-a','fridge-b','fridge-c'].map((fid,index)=>({fid,uid:'alice',role:index?'member':'owner',fridgeName:fid}))
  session.rowsByUid={alice:aliceMemberships,bob:[]}
  const {useAppStore}=await import('../../src/stores/app')
  const store=useAppStore()
  const initializing=store.init()

  await session.onUser({uid:'alice',email:'alice@example.test',displayName:'Alice'})
  await initializing
  expect(store.memberships.map(row=>row.fid)).toEqual(['fridge-a','fridge-b','fridge-c'])

  await store.selectFridge('fridge-b')
  await store.logout()
  await session.onUser(null)
  await session.onUser({uid:'bob',email:'bob@example.test',displayName:'Bob'})
  expect(store.user.uid).toBe('bob')
  expect(store.memberships).toEqual([])

  await store.logout()
  await session.onUser(null)
  session.calls=[]
  await session.onUser({uid:'alice',email:'alice@example.test',displayName:'Alice'})
  expect(store.memberships.map(row=>row.fid)).toEqual(['fridge-a','fridge-b','fridge-c'])
  expect(store.selectedFridgeId).toBe('fridge-b')
  expect(store.membership.fid).toBe('fridge-b')
  expect(store.fridge.id).toBe('fridge-b')
  expect(session.calls).toContain('item-watch')
 })

 it('소속·신청 컬렉션 그룹 조회에 필요한 두 인덱스 범위를 선언한다',()=>{
  const config=JSON.parse(readFileSync(resolve(process.cwd(),'firestore.indexes.json'),'utf8'))
  for(const collectionGroup of ['members','joinRequests']){
   const override=config.fieldOverrides.find(row=>row.collectionGroup===collectionGroup&&row.fieldPath==='uid')
   expect(override.indexes.map(index=>index.queryScope).sort()).toEqual(['COLLECTION','COLLECTION_GROUP'])
  }
 })

 it('이전 계정의 늦은 프로필 응답이 새 계정의 상태를 덮지 않는다',async()=>{
  let finishAliceProfile
  session.profileGates.alice={promise:new Promise(resolve=>{finishAliceProfile=resolve})}
  session.rowsByUid={alice:[{fid:'alice-fridge',uid:'alice'}],bob:[]}
  const {useAppStore}=await import('../../src/stores/app')
  const store=useAppStore()
  const initializing=store.init()
  const aliceLogin=session.onUser({uid:'alice',displayName:'Alice'})
  await session.onUser({uid:'bob',displayName:'Bob'})
  await initializing
  finishAliceProfile()
  await aliceLogin

  expect(store.user.uid).toBe('bob')
  expect(store.memberships).toEqual([])
  expect(store.ready).toBe(true)
 })

 it('Firebase 냉장고 선택은 전체 재조회와 구성원 중복 조회 전에 실시간 구독을 연다',async()=>{
  session.rowsByUid={alice:[{fid:'fridge-a',uid:'alice',role:'owner',fridgeName:'A'},{fid:'fridge-b',uid:'alice',role:'member',fridgeName:'B'}]}
  const {useAppStore}=await import('../../src/stores/app')
  const store=useAppStore()
  const initializing=store.init()
  await session.onUser({uid:'alice',email:'alice@example.test',displayName:'Alice'})
  await initializing
  session.calls=[]

  await store.selectFridge('fridge-a')

  expect(session.calls).toEqual(['members-watch','join-watch','item-watch','shopping-read','activity-read'])
  expect(store.fridgeLoading).toBe(false)
 })

 it('새로고침 직후 빈 캐시 스냅샷은 실제 빈 목록으로 처리하지 않고 서버 확인까지 로딩을 유지한다',async()=>{
  session.rowsByUid={alice:[{fid:'fridge-a',uid:'alice',role:'owner',fridgeName:'A'}]}
  session.itemCacheOnly=true
  const {useAppStore}=await import('../../src/stores/app')
  const store=useAppStore()
  const initializing=store.init()
  await session.onUser({uid:'alice',email:'alice@example.test',displayName:'Alice'})
  await initializing

  expect(store.fridgeLoading).toBe(true)
  expect(store.items).toEqual([])
  session.itemWatchers.at(-1)([],{fromCache:false})
  expect(store.fridgeLoading).toBe(false)
 })

 it('이전 냉장고 구독에서 늦게 도착한 권한 오류를 현재 화면 알림으로 띄우지 않는다',async()=>{
  session.rowsByUid={alice:[{fid:'fridge-a',uid:'alice',role:'owner',fridgeName:'A'},{fid:'fridge-b',uid:'alice',role:'owner',fridgeName:'B'}]}
  const {useAppStore}=await import('../../src/stores/app')
  const store=useAppStore()
  const initializing=store.init()
  await session.onUser({uid:'alice',email:'alice@example.test',displayName:'Alice'})
  await initializing

  await store.selectFridge('fridge-a')
  await store.selectFridge('fridge-b')
  session.itemErrors[0].onError({code:'permission-denied'})

  expect(store.selectedFridgeId).toBe('fridge-b')
  expect(store.toast).toBe('')
 })
})
