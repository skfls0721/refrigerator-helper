import { beforeEach, describe, expect, it } from 'vitest'
import { vi } from 'vitest'
vi.mock('../../src/firebase',()=>({db:null,auth:null,firebaseEnabled:false}))
import { FridgeRepository } from '../../src/repositories/FridgeRepository'
import { ItemRepository } from '../../src/repositories/ItemRepository'
import { RescueRepository } from '../../src/repositories/RescueRepository'

const user=(uid,displayName=uid)=>({uid,displayName})

describe('다중 냉장고 저장소 격리',()=>{
 beforeEach(()=>localStorage.clear())

 it('한 사용자가 서로 다른 냉장고에 각각 신청하고 승인받을 수 있다',async()=>{
  const fridges=new FridgeRepository(),ownerA=user('owner-a','주인 A'),ownerB=user('owner-b','주인 B'),guest=user('guest','손님')
  const a=await fridges.createFridge(ownerA,'A 냉장고'),b=await fridges.createFridge(ownerB,'B 냉장고')
  const codeA=await fridges.createInviteCode(a.fid,a.fridgeName,ownerA),codeB=await fridges.createInviteCode(b.fid,b.fridgeName,ownerB)
  const requestA=await fridges.submitJoinRequest(guest,codeA),requestB=await fridges.submitJoinRequest(guest,codeB)

  await expect(fridges.submitJoinRequest(guest,codeA)).rejects.toThrow('이미 이 냉장고에 가입 신청')
  expect((await fridges.findJoinRequests(guest.uid)).map(row=>row.fid).sort()).toEqual([a.fid,b.fid].sort())

  await fridges.approveJoinRequest(requestA)
  expect((await fridges.findMemberships(guest.uid)).map(row=>row.fid)).toEqual([a.fid])
  await fridges.approveJoinRequest(requestB)
  expect((await fridges.findMemberships(guest.uid)).map(row=>row.fid).sort()).toEqual([a.fid,b.fid].sort())
  expect(await fridges.members(a.fid)).toHaveLength(2)
  expect(await fridges.members(b.fid)).toHaveLength(2)
 })

 it('품목, 장보기와 구조 요청을 냉장고별로 분리한다',async()=>{
  const items=new ItemRepository(localStorage),fridges=new FridgeRepository(),rescues=new RescueRepository()
  const record=(id,name)=>({id,name,category:'채소',qty:1,expiryDate:'2026-12-20',storage:'냉장',zone:'shared',ownerId:'owner',status:'보관'})
  await items.save(record('same-id','A 대파'),'fridge-a')
  await items.save(record('same-id','B 양파'),'fridge-b')
  await fridges.saveShopping({id:'same-id',name:'A 우유',done:false},'fridge-a')
  await fridges.saveShopping({id:'same-id',name:'B 달걀',done:false},'fridge-b')
  await rescues.save({itemId:'same-id',itemName:'A 대파',status:'pending'},'fridge-a')

  expect((await items.list('fridge-a'))[0].name).toBe('A 대파')
  expect((await items.list('fridge-b'))[0].name).toBe('B 양파')
  expect((await fridges.shoppingList('fridge-a'))[0].name).toBe('A 우유')
  expect((await fridges.shoppingList('fridge-b'))[0].name).toBe('B 달걀')
  expect(await rescues.list('fridge-b')).toEqual([])
 })

 it('공용 품목의 즉시 구조 성공을 요청과 품목 상태에 함께 기록한다',async()=>{
  const items=new ItemRepository(localStorage),rescues=new RescueRepository()
  const item={id:'shared-1',name:'대파',category:'채소',qty:1,expiryDate:'2026-12-10',storage:'냉장',zone:'shared',ownerId:'owner',status:'임박'}
  await items.save(item,'fridge-a')
  await rescues.save({itemId:item.id,itemOwnerId:'owner',requesterId:'guest',status:'approved'},'fridge-a',{completeItem:true,item})
  expect((await rescues.list('fridge-a'))[0].status).toBe('approved')
  expect((await items.list('fridge-a'))[0].status).toBe('구조')
 })

 it('개인 품목의 승인·거절은 요청 상태와 승인된 품목만 종료 처리한다',async()=>{
  const items=new ItemRepository(localStorage),rescues=new RescueRepository()
  const approved={id:'private-1',name:'우유',category:'유제품',qty:1,expiryDate:'2026-12-10',storage:'냉장',zone:'personal',ownerId:'owner',status:'임박'}
  const rejected={...approved,id:'private-2',name:'두부'}
  await items.save(approved,'fridge-a');await items.save(rejected,'fridge-a')
  await rescues.save({itemId:approved.id,status:'pending'},'fridge-a')
  await rescues.save({itemId:rejected.id,status:'pending'},'fridge-a')
  await rescues.resolve({itemId:approved.id},true,'fridge-a',approved)
  await rescues.resolve({itemId:rejected.id},false,'fridge-a',rejected)
  expect((await items.list('fridge-a')).find(row=>row.id===approved.id).status).toBe('구조')
  expect((await items.list('fridge-a')).find(row=>row.id===rejected.id).status).toBe('임박')
  expect((await rescues.list('fridge-a')).map(row=>row.status).sort()).toEqual(['approved','rejected'])
 })
})
