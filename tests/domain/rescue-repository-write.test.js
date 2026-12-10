import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestore=vi.hoisted(()=>({doc:vi.fn((db,...parts)=>({path:parts.join('/')})),setDoc:vi.fn(),serverTimestamp:vi.fn(()=> 'server-time'),writeBatch:vi.fn()}))
vi.mock('../../src/firebase',()=>({db:{},firebaseEnabled:true}))
vi.mock('firebase/firestore',()=>({
 collection:vi.fn(),doc:firestore.doc,getDocs:vi.fn(),setDoc:firestore.setDoc,
 serverTimestamp:firestore.serverTimestamp,writeBatch:firestore.writeBatch,onSnapshot:vi.fn(),
}))

import { RescueRepository } from '../../src/repositories/RescueRepository'

describe('Firebase 구조 요청 저장',()=>{
 beforeEach(()=>{
  firestore.doc.mockClear()
  firestore.setDoc.mockReset().mockResolvedValue(undefined)
  firestore.writeBatch.mockReset().mockImplementation(()=>({set:vi.fn(),update:vi.fn(),commit:vi.fn().mockResolvedValue(undefined)}))
 })

 it('개인칸 요청은 선행 조회 없이 단일 쓰기로 보내고 화면 상태는 저장하지 않는다',async()=>{
  const request={itemId:'milk',itemOwnerId:'owner',requesterId:'member',status:'pending',saving:true}
  await new RescueRepository().save(request,'fridge-1')
  expect(firestore.setDoc).toHaveBeenCalledOnce()
  expect(firestore.setDoc.mock.calls[0][0]).toMatchObject({path:'fridges/fridge-1/rescues/milk'})
  expect(firestore.setDoc.mock.calls[0][1]).toMatchObject({itemId:'milk',status:'pending',createdAt:'server-time'})
  expect(firestore.setDoc.mock.calls[0][1]).not.toHaveProperty('saving')
  expect(firestore.writeBatch).not.toHaveBeenCalled()
 })

 it('공용칸 구조와 품목 종료는 단일 batch로 원자적으로 저장한다',async()=>{
  const batch={set:vi.fn(),update:vi.fn(),commit:vi.fn().mockResolvedValue(undefined)}
  firestore.writeBatch.mockReturnValue(batch)
  await new RescueRepository().save({itemId:'milk',itemOwnerId:'owner',requesterId:'member',status:'approved'},'fridge-1',{completeItem:true})
  expect(batch.set).toHaveBeenCalledWith({path:'fridges/fridge-1/rescues/milk'},expect.objectContaining({status:'approved'}))
  expect(batch.update).toHaveBeenCalledWith({path:'fridges/fridge-1/items/milk'},expect.objectContaining({status:'구조'}))
  expect(batch.commit).toHaveBeenCalledOnce()
 })
})
