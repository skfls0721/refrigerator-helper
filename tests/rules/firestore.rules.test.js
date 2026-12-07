// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { collection, collectionGroup, doc, getDoc, getDocs, query, setDoc, updateDoc, deleteDoc, where, writeBatch } from 'firebase/firestore'
let env
const validItem={name:'대파',category:'채소',qty:2,expiryDate:'2026-12-20',storage:'냉장',zone:'shared',ownerId:'owner',ownerName:'민지',status:'보관'}
beforeAll(async()=>{env=await initializeTestEnvironment({projectId:'demo-fridge-rescue',firestore:{rules:await readFile('firestore.rules','utf8')}})})
afterAll(async()=>{await env.cleanup()})
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async context=>{const db=context.firestore();await setDoc(doc(db,'fridges/f1'),{name:'우리집',ownerId:'owner'});await setDoc(doc(db,'fridges/f1/members/owner'),{uid:'owner',role:'owner',displayName:'민지'});await setDoc(doc(db,'fridges/f1/members/member'),{uid:'member',role:'member',displayName:'준호'});await setDoc(doc(db,'fridges/f1/items/shared'),validItem);await setDoc(doc(db,'fridges/f1/items/private'),{...validItem,zone:'personal'});await setDoc(doc(db,'inviteCodes/ABC123'),{fridgeId:'f1',fridgeName:'우리집',createdBy:'owner'});await setDoc(doc(db,'posts/public-post'),{authorId:'owner',authorName:'민지',title:'공개 글',body:'재료 이야기',ingredients:['대파']})})})
describe('Firestore Security Rules',()=>{
 it('비로그인 사용자의 냉장고 접근을 거절한다',async()=>{await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'fridges/f1')))});
 it('비구성원의 냉장고 조회를 거절한다',async()=>{await assertFails(getDoc(doc(env.authenticatedContext('outsider').firestore(),'fridges/f1')))});
 it('구성원은 공용 품목을 수정할 수 있다',async()=>{await assertSucceeds(updateDoc(doc(env.authenticatedContext('member').firestore(),'fridges/f1/items/shared'),{qty:3}))});
 it('다른 구성원은 개인칸 품목을 수정할 수 없다',async()=>{await assertFails(updateDoc(doc(env.authenticatedContext('member').firestore(),'fridges/f1/items/private'),{qty:3}))});
 it('소유자는 개인칸 품목을 수정할 수 있다',async()=>{await assertSucceeds(updateDoc(doc(env.authenticatedContext('owner').firestore(),'fridges/f1/items/private'),{qty:3}))});
 it('품목 삭제를 거절하고 유효하지 않은 수량을 차단한다',async()=>{const db=env.authenticatedContext('member').firestore();await assertFails(deleteDoc(doc(db,'fridges/f1/items/shared')));await assertFails(updateDoc(doc(db,'fridges/f1/items/shared'),{qty:0}))});
 it('종료 상태 품목의 수정을 거절한다',async()=>{await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'fridges/f1/items/closed'),{...validItem,status:'폐기'}));await assertFails(updateDoc(doc(env.authenticatedContext('owner').firestore(),'fridges/f1/items/closed'),{memo:'수정 시도'}))});
 it('초대 코드는 문서 단건 조회만 허용한다',async()=>{await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'inviteCodes/ABC123'),{fridgeId:'f1',createdBy:'owner'}));const db=env.authenticatedContext('member').firestore();await assertSucceeds(getDoc(doc(db,'inviteCodes/ABC123')));await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'inviteCodes/ABC123')));await assertFails(getDocs(collection(db,'inviteCodes')))})
 it('초대 코드로 가입 신청은 가능하지만 신청자가 구성원을 직접 만들 수 없다',async()=>{const db=env.authenticatedContext('applicant').firestore();await assertSucceeds(setDoc(doc(db,'fridges/f1/joinRequests/applicant'),{uid:'applicant',displayName:'가람',code:'ABC123',status:'pending'}));await assertFails(setDoc(doc(db,'fridges/f1/members/applicant'),{uid:'applicant',displayName:'가람',role:'member'}))})
 it('냉장고 생성 batch 안에서 주인 구성원을 함께 만든다',async()=>{const db=env.authenticatedContext('new-owner').firestore(),batch=writeBatch(db);batch.set(doc(db,'fridges/new-fridge'),{name:'새 냉장고',ownerId:'new-owner'});batch.set(doc(db,'fridges/new-fridge/members/new-owner'),{uid:'new-owner',displayName:'나',role:'owner'});await assertSucceeds(batch.commit())})
 it('구성원 그룹 조회는 uid 필터를 건 자기 문서만 허용한다',async()=>{const db=env.authenticatedContext('member').firestore();await assertSucceeds(getDocs(query(collectionGroup(db,'members'),where('uid','==','member'))));await assertFails(getDocs(collectionGroup(db,'members')))})
 it('냉털 광장은 비로그인 읽기를 허용하고 작성은 로그인 사용자에게만 허용한다',async()=>{const guest=env.unauthenticatedContext().firestore(),member=env.authenticatedContext('member').firestore();await assertSucceeds(getDoc(doc(guest,'posts/public-post')));await assertFails(setDoc(doc(guest,'posts/guest-post'),{authorId:'guest',authorName:'손님',title:'글',body:'본문'}));await assertSucceeds(setDoc(doc(member,'posts/member-post'),{authorId:'member',authorName:'준호',title:'글',body:'본문',ingredients:[]}))})
 it('글 작성자는 본인 글만 수정할 수 있다',async()=>{const member=env.authenticatedContext('member').firestore();await assertFails(updateDoc(doc(member,'posts/public-post'),{title:'무단 수정'}));await assertSucceeds(updateDoc(doc(env.authenticatedContext('owner').firestore(),'posts/public-post'),{title:'제목 변경'}))})
})
