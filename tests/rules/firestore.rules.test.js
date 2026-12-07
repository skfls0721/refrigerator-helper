// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc } from 'firebase/firestore'
let env
const validItem={name:'대파',category:'채소',qty:2,expiryDate:'2026-12-20',storage:'냉장',zone:'shared',ownerId:'owner',ownerName:'민지',status:'보관'}
beforeAll(async()=>{env=await initializeTestEnvironment({projectId:'demo-fridge-rescue',firestore:{rules:await readFile('firestore.rules','utf8')}})})
afterAll(async()=>{await env.cleanup()})
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async context=>{const db=context.firestore();await setDoc(doc(db,'fridges/f1'),{name:'우리집',ownerId:'owner'});await setDoc(doc(db,'fridges/f1/members/owner'),{role:'owner',displayName:'민지'});await setDoc(doc(db,'fridges/f1/members/member'),{role:'member',displayName:'준호'});await setDoc(doc(db,'fridges/f1/items/shared'),validItem);await setDoc(doc(db,'fridges/f1/items/private'),{...validItem,zone:'personal'})})})
describe('Firestore Security Rules',()=>{
 it('비로그인 사용자의 냉장고 접근을 거절한다',async()=>{await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'fridges/f1')))});
 it('비구성원의 냉장고 조회를 거절한다',async()=>{await assertFails(getDoc(doc(env.authenticatedContext('outsider').firestore(),'fridges/f1')))});
 it('구성원은 공용 품목을 수정할 수 있다',async()=>{await assertSucceeds(updateDoc(doc(env.authenticatedContext('member').firestore(),'fridges/f1/items/shared'),{qty:3}))});
 it('다른 구성원은 개인칸 품목을 수정할 수 없다',async()=>{await assertFails(updateDoc(doc(env.authenticatedContext('member').firestore(),'fridges/f1/items/private'),{qty:3}))});
 it('소유자는 개인칸 품목을 수정할 수 있다',async()=>{await assertSucceeds(updateDoc(doc(env.authenticatedContext('owner').firestore(),'fridges/f1/items/private'),{qty:3}))});
 it('품목 삭제를 거절하고 유효하지 않은 수량을 차단한다',async()=>{const db=env.authenticatedContext('member').firestore();await assertFails(deleteDoc(doc(db,'fridges/f1/items/shared')));await assertFails(updateDoc(doc(db,'fridges/f1/items/shared'),{qty:0}))});
 it('종료 상태 품목의 수정을 거절한다',async()=>{await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'fridges/f1/items/closed'),{...validItem,status:'폐기'}));await assertFails(updateDoc(doc(env.authenticatedContext('owner').firestore(),'fridges/f1/items/closed'),{memo:'수정 시도'}))});
 it('초대 코드는 문서 단건 조회만 허용한다',async()=>{await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'inviteCodes/ABC123'),{fridgeId:'f1',createdBy:'owner'}));const db=env.authenticatedContext('member').firestore();await assertSucceeds(getDoc(doc(db,'inviteCodes/ABC123')));await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'inviteCodes/ABC123')));await assertFails(getDocs(collection(db,'inviteCodes')))})
})
