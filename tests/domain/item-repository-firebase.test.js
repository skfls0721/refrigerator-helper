import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestore=vi.hoisted(()=>({snapshot:null,doc:vi.fn((database,...parts)=>({path:parts.join('/')})),getDoc:vi.fn(),setDoc:vi.fn(),updateDoc:vi.fn(),deleteField:vi.fn(()=>({kind:'delete-field'}))}))

vi.mock('../../src/firebase',()=>({db:{},firebaseEnabled:true}))
vi.mock('firebase/firestore',()=>({
 collection:vi.fn(),doc:firestore.doc,getDoc:firestore.getDoc,getDocs:vi.fn(),setDoc:firestore.setDoc,
 updateDoc:firestore.updateDoc,deleteField:firestore.deleteField,deleteDoc:vi.fn(),onSnapshot:vi.fn(),query:vi.fn(),orderBy:vi.fn(),
}))

import { ItemRepository } from '../../src/repositories/ItemRepository'

describe('Firebase 품목 저장',()=>{
 beforeEach(()=>{
  firestore.snapshot=null
  firestore.getDoc.mockReset().mockImplementation(async()=>firestore.snapshot)
  firestore.setDoc.mockReset().mockResolvedValue(undefined)
  firestore.updateDoc.mockReset().mockResolvedValue(undefined)
  firestore.deleteField.mockClear()
 })

 it('기존 품목을 수정할 때 Rules가 보호하는 생성 시각과 소유 정보를 덮어쓰지 않는다',async()=>{
  const timestamp={toMillis:()=>1000}
  firestore.snapshot={exists:()=>true,data:()=>({createdAt:timestamp,category:'채소',zone:'personal',ownerId:'owner',ownerName:'주인'})}
  const item={id:'item-1',name:'당근',qty:1,expiryDate:'2026-12-10',memo:'',status:'보관',createdAt:1000,category:'채소',zone:'personal',ownerId:'owner',ownerName:'주인'}
  await new ItemRepository().save(item,'fridge-1')

  expect(firestore.updateDoc).toHaveBeenCalledWith({path:'fridges/fridge-1/items/item-1'},{name:'당근',qty:1,expiryDate:'2026-12-10',memo:'',status:'보관',zone:'personal'})
  expect(firestore.setDoc).not.toHaveBeenCalled()
 })

 it('Undo에서 closedAt 제거는 Firestore deleteField로 부분 갱신한다',async()=>{
  firestore.snapshot={exists:()=>true,data:()=>({closedAt:2000})}
  const item={id:'item-2',name:'우유',qty:1,expiryDate:'2026-12-10',memo:'',status:'보관'}
  await new ItemRepository().save(item,'fridge-1')

  expect(firestore.deleteField).toHaveBeenCalledOnce()
  expect(firestore.updateDoc).toHaveBeenCalledWith({path:'fridges/fridge-1/items/item-2'},{name:'우유',qty:1,expiryDate:'2026-12-10',memo:'',status:'보관',closedAt:{kind:'delete-field'}})
 })

 it('신규 품목은 기존처럼 새 문서로 생성한다',async()=>{
  firestore.snapshot={exists:()=>false}
  const item={id:'item-3',name:'대파',qty:1,expiryDate:'2026-12-10',memo:'',status:'보관',createdAt:3000,category:'채소',storage:'냉장',zone:'shared',ownerId:'owner',ownerName:'주인'}
  await new ItemRepository().save(item,'fridge-1')

  expect(firestore.setDoc).toHaveBeenCalledWith({path:'fridges/fridge-1/items/item-3'},expect.objectContaining({name:'대파',createdAt:3000}))
  expect(firestore.updateDoc).not.toHaveBeenCalled()
 })

 it('편집 저장은 존재 확인 읽기 없이 바로 부분 업데이트한다',async()=>{
  const repo=new ItemRepository()
  const item={id:'item-fast',name:'우유',qty:2,expiryDate:'2026-12-20',memo:'',status:'보관'}
  await repo.update(item,'fridge-1')
  expect(firestore.getDoc).not.toHaveBeenCalled()
  expect(firestore.updateDoc).toHaveBeenCalledWith({path:'fridges/fridge-1/items/item-fast'},{name:'우유',qty:2,expiryDate:'2026-12-20',memo:'',status:'보관'})
 })

 it('신규 품목 저장은 존재 확인 읽기 없이 바로 생성한다',async()=>{
  const repo=new ItemRepository()
  const item={id:'item-fast-create',name:'대파',qty:1,expiryDate:'2026-12-20',memo:'',status:'보관'}
  await repo.create(item,'fridge-1')
  expect(firestore.getDoc).not.toHaveBeenCalled()
  expect(firestore.setDoc).toHaveBeenCalledOnce()
 })
})
