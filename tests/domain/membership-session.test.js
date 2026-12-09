import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const session=vi.hoisted(()=>({onUser:null,rowsByUid:{},requestsByUid:{},profileGates:{}}))

vi.mock('../../src/firebase',()=>({firebaseEnabled:true,demoEnabled:false}))
vi.mock('../../src/repositories/AuthRepository',()=>({authRepository:{
 subscribe:vi.fn(onUser=>{session.onUser=onUser;return vi.fn()}),
 logout:vi.fn(async()=>{}),
}}))
vi.mock('../../src/repositories/ActivityRepository',()=>({activityRepository:{add:vi.fn(async()=>{})}}))
vi.mock('../../src/services/FridgeService',()=>({fridgeService:{
 list:vi.fn(async()=>[]),
}}))
vi.mock('../../src/repositories/ItemRepository',()=>({ItemRepository:class {
 watch=vi.fn(()=>vi.fn())
}}))
vi.mock('../../src/repositories/FridgeRepository',()=>({FridgeRepository:class {
 ensureUserProfile=vi.fn(async user=>session.profileGates?.[user.uid]?.promise)
 findMemberships=vi.fn(async uid=>session.rowsByUid[uid]||[])
 findJoinRequests=vi.fn(async uid=>session.requestsByUid[uid]||[])
 watchMemberships=vi.fn(()=>vi.fn())
 watchJoinRequests=vi.fn(()=>vi.fn())
 members=vi.fn(async()=>[])
 watchMembers=vi.fn(()=>vi.fn())
 watchPendingJoinRequests=vi.fn(()=>vi.fn())
 shoppingList=vi.fn(async()=>[])
 activityList=vi.fn(async()=>[])
}}))
vi.mock('../../src/repositories/RescueRepository',()=>({RescueRepository:class {
 list=vi.fn(async()=>[])
 watch=vi.fn(()=>vi.fn())
}}))
vi.mock('../../src/domain/events',()=>({fridgeEvents:{subscribe:vi.fn(()=>vi.fn())}}))

describe('로그인 세션별 냉장고 소속 복원',()=>{
 beforeEach(()=>{
  localStorage.clear()
  session.onUser=null;session.rowsByUid={};session.requestsByUid={};session.profileGates={}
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
  await session.onUser({uid:'alice',email:'alice@example.test',displayName:'Alice'})
  expect(store.memberships.map(row=>row.fid)).toEqual(['fridge-a','fridge-b','fridge-c'])
  expect(store.selectedFridgeId).toBe('fridge-b')
  expect(store.membership.fid).toBe('fridge-b')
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
})
