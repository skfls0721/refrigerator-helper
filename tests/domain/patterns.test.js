import { describe, it, expect, vi } from 'vitest'
import { ItemBuilder, ItemFactory, ItemState, ExpiryPolicyFactory, SortStrategy, ValidationChain, FridgeEventBus, rescuedScore, wasteRate, expiryLabel } from '../../src/domain/item'
import { CommandInvoker, ItemStatusCommand } from '../../src/domain/commands'
import { FridgeService } from '../../src/services/FridgeService'
import { decorateItemCard } from '../../src/domain/itemDecorators'
import { PostBuilder, PostSortStrategy } from '../../src/domain/post'
import { CachedPostRepository } from '../../src/repositories/PostRepository'
import { normalizeInviteCode, validateFridgeName } from '../../src/domain/fridge'
import { chooseJoinRequest, chooseMembership, selectMembership } from '../../src/domain/membership'
import recipes from '../../src/data/recipes.json'
import { authErrorMessage } from '../../src/domain/authErrors'
import { CommunityService } from '../../src/services/CommunityService'
import { ItemAdapter } from '../../src/adapters/ItemAdapter'
import { PostAdapter } from '../../src/adapters/PostAdapter'
const good={name:'대파',category:'채소',qty:2,expiryDate:'2026-12-20',storage:'냉장',zone:'shared',status:'보관',ownerId:'u1',ownerName:'민지'}
describe('냉장고 구조대 도메인 패턴',()=>{
 it('Singleton Firebase 구성 모듈은 단일 앱 인스턴스를 제공한다',async()=>{const m=await import('../../src/firebase');expect(m.app===null||typeof m.app==='object').toBe(true);expect((await import('../../src/firebase')).auth).toBe(m.auth)})
 it('Repository 계약은 목록·저장 작업을 서비스에서 위임받는다',async()=>{const repo={list:vi.fn().mockResolvedValue([good]),save:vi.fn().mockResolvedValue(good)};const svc=new FridgeService(repo);expect(await svc.list('f1')).toEqual([good]);expect(repo.list).toHaveBeenCalledWith('f1')})
 it('Item·Post Adapter는 Timestamp를 숫자로 바꾸고 저장 전 UI 필드를 제거한다',()=>{const item=ItemAdapter.fromDocument({id:'a',data:()=>({createdAt:{toMillis:()=>42},closedAt:{toMillis:()=>50},name:'대파'})});expect(item).toMatchObject({id:'a',createdAt:42,closedAt:50});expect(ItemAdapter.toDocument(item)).not.toHaveProperty('id');const post=PostAdapter.fromDocument({id:'p1',data:()=>({createdAt:{toMillis:()=>75},updatedAt:{toMillis:()=>90},title:'공유',likesCount:3})});expect(post).toMatchObject({createdAt:75,updatedAt:90});expect(PostAdapter.toDocument(post)).not.toHaveProperty('likesCount')})
 it('Factory Method는 종류별 보관 기본값을 만든다',()=>{expect(ItemFactory.create('냉동식품',{name:'블루베리'})).toMatchObject({storage:'냉동',category:'냉동식품'})})
 it('품목 폼에 종류별 보관·유통기한 제안을 제공하고 로컬 날짜를 유지한다',()=>{expect(ItemFactory.defaults('냉동식품',new Date(2026,11,8,12))).toEqual({storage:'냉동',expiryDate:'2027-01-07'});expect(ItemFactory.defaults('육류',new Date(2026,11,8,12))).toEqual({storage:'냉장',expiryDate:'2026-12-11'})})
 it('Builder는 필수값 누락을 거절한다',()=>{expect(()=>new ItemBuilder().set('qty',1).build()).toThrow('품목 이름')})
 it('State는 종료한 품목 편집을 금지한다',()=>{expect(new ItemState('폐기').canEdit()).toBe(false);expect(()=>new ItemState('폐기').transition('소비')).toThrow()})
 it('Strategy는 임박순·소유자순 등 정렬을 교체한다',()=>{expect([{...good,ownerName:'준호'},{...good,ownerName:'가람'}].sort(SortStrategy.owner)[0].ownerName).toBe('가람')})
 it('Observer는 구독 통지와 해제를 지원한다',()=>{const bus=new FridgeEventBus(), fn=vi.fn(), off=bus.subscribe(fn);bus.publish({type:'save'});off();bus.publish({type:'save'});expect(fn).toHaveBeenCalledTimes(1)})
 it('Command는 종료 시각을 기록하고 Undo에서 함께 원복한다',async()=>{const item={status:'보관'}, save=vi.fn(), invoker=new CommandInvoker();await invoker.execute(new ItemStatusCommand(item,'소비',save));expect(item.status).toBe('소비');expect(item.closedAt).toEqual(expect.any(Number));await invoker.undo();expect(item.status).toBe('보관');expect(item.closedAt).toBeUndefined()})
 it('Chain은 첫 입력 오류에서 중단한다',()=>{expect(new ValidationChain().validate({...good,name:'',qty:0})).toEqual(['품목 이름을 입력해 주세요.'])})
 it('Facade는 품목 생성을 저장소에 연결한다',async()=>{const repo={save:vi.fn(async x=>x)};const svc=new FridgeService(repo);const result=await svc.add(good,{uid:'u1',displayName:'민지'},'f');expect(result.ownerId).toBe('u1');expect(repo.save).toHaveBeenCalled()})
 it('구조 점수와 낭비율 계산을 처리한다',()=>{expect(rescuedScore(2)).toBe(20);expect(wasteRate({discarded:1,consumed:2,rescued:1})).toBe(25);expect(wasteRate()).toBe(0)})
 it('보관방식별 임박 기준을 적용한다',()=>{expect(ExpiryPolicyFactory.forStorage('냉동').days).toBe(14);expect(ExpiryPolicyFactory.forStorage('실온').days).toBe(7)})
 it('Decorator는 임박·내 음식·진행 중 구조 요청 배지를 조합한다',()=>{expect(decorateItemCard({...good,status:'임박'},{isOwn:true,rescuePending:true}).badges).toEqual(['임박','내 음식','구조 요청 중'])})
 it('광장 Builder는 태그를 정리하고 제목 길이를 검증한다',()=>{expect(new PostBuilder().set('title','대파 요리').set('body','간단한 한 끼').set('ingredients',[' 대파 ','대파']).build().ingredients).toEqual(['대파']);expect(()=>new PostBuilder().set('title','x'.repeat(51)).build()).toThrow('50자 이하')})
 it('광장 Strategy는 인기순을 좋아요 수로 정렬하고 동률이면 최신 글을 먼저 둔다',()=>{const posts=[{likesCount:3,createdAt:10},{likesCount:5,createdAt:5},{likesCount:5,createdAt:20}];expect(posts.sort(PostSortStrategy.popular).map(p=>p.createdAt)).toEqual([20,5,10])})
 it('Proxy는 글 목록 결과를 캐시하고 생성 후 비운다',async()=>{const repository={list:vi.fn().mockResolvedValue({posts:[]}),create:vi.fn().mockResolvedValue({id:'p1'})},proxy=new CachedPostRepository(repository);await proxy.list({sort:'latest'});await proxy.list({sort:'latest'});expect(repository.list).toHaveBeenCalledTimes(1);await proxy.create({});await proxy.list({sort:'latest'});expect(repository.list).toHaveBeenCalledTimes(2)})
 it('냉장고 이름과 초대 코드를 저장 전에 검증한다',()=>{expect(validateFridgeName(' 우리집 ')).toBe('우리집');expect(()=>validateFridgeName('   ')).toThrow('이름을 입력');expect(normalizeInviteCode('ab23cd')).toBe('AB23CD');expect(()=>normalizeInviteCode('ABC')).toThrow('6자리')})
 it('여러 냉장고에서 선택한 소속만 열고, 기억한 냉장고는 본인 소속일 때만 복원한다',()=>{const rows=[{fid:'old',joinedAt:1},{fid:'new',joinedAt:2}];expect(selectMembership(rows,{requestedFid:'old'}).fid).toBe('old');expect(selectMembership(rows,{requestedFid:'outside'})).toBeNull();expect(selectMembership(rows,{lastFid:'new'}).fid).toBe('new');expect(selectMembership(rows,{lastFid:'outside'})).toBeNull();expect(selectMembership([rows[0]]).fid).toBe('old');expect(chooseMembership(rows)).toBeNull();expect(chooseMembership(rows,'new').fid).toBe('new');expect(chooseJoinRequest([{fid:'rejected',status:'rejected',requestedAt:9},{fid:'pending',status:'pending',requestedAt:1}]).fid).toBe('pending')})
 it('정적 요리 추천은 10개 이상이며 재료 목록을 갖는다',()=>{expect(recipes.length).toBeGreaterThanOrEqual(10);expect(recipes.every(recipe=>recipe.match.length>0)).toBe(true)})
 it('냉장·냉동·실온의 임박 판정 경계일을 지킨다',()=>{const today=new Date(2026,11,8);expect(expiryLabel({storage:'냉장',expiryDate:'2026-12-11'},today).status).toBe('임박');expect(expiryLabel({storage:'냉장',expiryDate:'2026-12-12'},today).status).toBe('보관');expect(expiryLabel({storage:'냉동',expiryDate:'2026-12-22'},today).status).toBe('임박');expect(expiryLabel({storage:'냉동',expiryDate:'2026-12-23'},today).status).toBe('보관');expect(expiryLabel({storage:'실온',expiryDate:'2026-12-15'},today).status).toBe('임박');expect(expiryLabel({storage:'실온',expiryDate:'2026-12-16'},today).status).toBe('보관')})
 it('Firebase 로그인 오류를 사용자용 한국어 안내로 바꾼다',()=>{expect(authErrorMessage({code:'auth/invalid-credential'})).toContain('이메일 또는 비밀번호');expect(authErrorMessage({code:'auth/network-request-failed'})).toContain('네트워크');expect(authErrorMessage({code:'auth/unexpected',message:'기타 오류'})).toBe('기타 오류')})
 it('광장 글과 댓글 삭제는 작성자 또는 해당 글 작성자에게만 허용한다',async()=>{const repository={get:vi.fn().mockResolvedValue({id:'p1',authorId:'owner'}),comments:vi.fn().mockResolvedValue([{id:'c1',authorId:'commenter'}]),remove:vi.fn(),removeComment:vi.fn()};const service=new CommunityService(repository);await expect(service.remove('p1',{uid:'other'})).rejects.toThrow('작성자만');await service.remove('p1',{uid:'owner'});await expect(service.removeComment('p1','c1',{uid:'other'})).rejects.toThrow('댓글 작성자');await service.removeComment('p1','c1',{uid:'owner'});await service.removeComment('p1','c1',{uid:'commenter'});expect(repository.remove).toHaveBeenCalledTimes(1);expect(repository.removeComment).toHaveBeenCalledTimes(2)})
})
