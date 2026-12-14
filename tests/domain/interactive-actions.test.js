// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import router from '../../src/router'
import { useAppStore } from '../../src/stores/app'
import FridgesView from '../../src/views/FridgesView.vue'
import DashboardView from '../../src/views/DashboardView.vue'
import ItemCard from '../../src/components/ItemCard.vue'
import { fridgeService } from '../../src/services/FridgeService'
import { RescueRepository } from '../../src/repositories/RescueRepository'

describe('냉장고·레시피 화면의 주요 버튼', () => {
  let pinia
  let store
  let wrapper

  beforeEach(async () => {
    localStorage.clear()
    pinia = createPinia()
    setActivePinia(pinia)
    store = useAppStore()
    store.user = { uid: 'test-user', email: 'test@example.com', displayName: '테스트' }
    store.ready = true
    store.memberships = []
    store.membershipStatus = 'none'
    window.__appStore = store
    window.__authReady = Promise.resolve()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.restoreAllMocks()
  })

  it('냉장고 생성 실패 시 기존 공간으로 이동하지 않고, 초대 코드도 지우지 않는다', async () => {
    store.fridge = { id: 'existing-fridge', name: '기존 냉장고' }
    vi.spyOn(store, 'createFridge').mockResolvedValue(false)
    vi.spyOn(store, 'applyInviteCode').mockResolvedValue(false)
    await router.push('/fridges')
    wrapper = mount(FridgesView, { global: { plugins: [pinia, router] } })

    const forms = wrapper.findAll('.fridge-action-card form')
    await forms[0].find('input').setValue('새 냉장고')
    await forms[0].trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/fridges')

    await forms[1].find('input').setValue('ABC123')
    await forms[1].trigger('submit')
    await flushPromises()
    expect(forms[1].find('input').element.value).toBe('ABC123')
  })

  it('레시피 보기 버튼이 상세 내용을 열고 닫기 버튼으로 닫힌다', async () => {
    const membership = { fid: 'demo-fridge', fridgeName: '테스트 냉장고', role: 'owner' }
    store.memberships = [membership]
    store.selectedFridgeId = membership.fid
    store.membership = membership
    store.membershipStatus = 'member'
    store.fridge = { id: membership.fid, name: membership.fridgeName }
    store.activeNav = 'recipes'
    vi.spyOn(store, 'selectFridge').mockResolvedValue(true)
    await router.push(`/fridge/${membership.fid}/recipes`)
    wrapper = mount(DashboardView, {
      global: { plugins: [pinia, router], stubs: { Sidebar: true, ItemCard: true, ItemForm: true } },
    })
    await flushPromises()

    await wrapper.find('.recipe-info button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    expect(wrapper.find('.recipe-dialog ol li').exists()).toBe(true)
    await wrapper.find('.recipe-dialog-close').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('설정 메뉴를 누르면 설정 화면으로 이동한다', async () => {
    const membership = { fid: 'demo-fridge', fridgeName: '테스트 냉장고', role: 'owner' }
    store.memberships = [membership]
    store.selectedFridgeId = membership.fid
    store.membership = membership
    store.membershipStatus = 'member'
    store.fridge = { id: membership.fid, name: membership.fridgeName }
    vi.spyOn(store, 'selectFridge').mockResolvedValue(true)
    await router.push(`/fridge/${membership.fid}/overview`)
    wrapper = mount(DashboardView, {
      global: { plugins: [pinia, router], stubs: { Sidebar: true, ItemCard: true, ItemForm: true } },
    })
    await flushPromises()

    const fridgeManagementButton = wrapper.findAll('button').find((button) => button.text().includes('냉장고 관리'))
    expect(fridgeManagementButton).toBeTruthy()
    await fridgeManagementButton.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`/fridge/${membership.fid}/settings`)

    await router.push(`/fridge/${membership.fid}/overview`)
    await flushPromises()
    const settingsButton = wrapper.findAll('.mobile-nav button').find((button) => button.text().includes('설정'))
    expect(settingsButton).toBeTruthy()
    await settingsButton.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe(`/fridge/${membership.fid}/settings`)
    expect(store.activeNav).toBe('settings')
  })

  it('냉장고 설정에서 주인만 삭제를 시작하고 확인 후 목록으로 돌아간다', async () => {
    const membership = { fid: 'demo-fridge', fridgeName: '테스트 냉장고', role: 'owner' }
    store.memberships = [membership]
    store.selectedFridgeId = membership.fid
    store.membership = membership
    store.membershipStatus = 'member'
    store.fridge = { id: membership.fid, name: membership.fridgeName }
    vi.spyOn(store, 'selectFridge').mockResolvedValue(true)
    let finishDelete
    vi.spyOn(store, 'deleteFridge').mockReturnValue(new Promise(resolve => { finishDelete = resolve }))
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await router.push(`/fridge/${membership.fid}/settings`)
    wrapper = mount(DashboardView, {
      global: { plugins: [pinia, router], stubs: { Sidebar: true, ItemCard: true, ItemForm: true } },
    })
    await flushPromises()

    const deleteButton = wrapper.find('.danger-zone button')
    expect(deleteButton.text()).toContain('이 냉장고 삭제하기')
    await deleteButton.trigger('click')
    await flushPromises()
    expect(window.confirm).toHaveBeenCalled()
    expect(store.deleteFridge).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.path).toBe('/fridges')
    finishDelete(true)
    await flushPromises()
  })

  it('임박한 다른 구성원 재료 카드에서 구조 요청 동작을 제공한다', async () => {
    const item={id:'milk',name:'우유',category:'유제품',storage:'냉장',zone:'personal',status:'임박',qty:1,days:2,label:'D-2',canClose:true}
    wrapper=mount(ItemCard,{props:{item,rescue:true,editable:false}})
    const request=wrapper.find('.rescue-link')
    expect(request.exists()).toBe(true)
    expect(request.text()).toContain('구조 요청')
    await request.trigger('click')
    expect(wrapper.emitted('rescue')?.[0]).toEqual([item])
  })

  it('구조 요청 버튼을 누르면 다른 대원의 개인칸 임박 식재료가 선택 창에 표시된다', async () => {
    const membership={fid:'demo-fridge',fridgeName:'테스트 냉장고',role:'owner'}
    store.memberships=[membership];store.selectedFridgeId=membership.fid;store.membership=membership
    store.membershipStatus='member';store.fridge={id:membership.fid,name:membership.fridgeName};store.activeNav='rescue'
    store.items=[{id:'yogurt',name:'요거트',category:'유제품',storage:'냉장',zone:'personal',ownerId:'other-user',ownerName:'사용자1',qty:1,expiryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),status:'보관'}]
    vi.spyOn(store,'selectFridge').mockResolvedValue(true)
    const requestRescue=vi.spyOn(store,'requestRescue').mockResolvedValue()
    await router.push(`/fridge/${membership.fid}/rescue`)
    wrapper=mount(DashboardView,{global:{plugins:[pinia,router],stubs:{Sidebar:true,ItemForm:true}}})
    await flushPromises()

    expect(wrapper.find('.expiry-policy-note').text()).toContain('냉동: D-14 이내')
    expect(wrapper.find('#rescue-available-items').text()).toContain('요거트')
    expect(wrapper.find('#rescue-available-items .rescue-link').exists()).toBe(true)
    expect(wrapper.find('#rescue-available-items [role="dialog"]').exists()).toBe(false)
    await wrapper.find('#rescue-available-items .rescue-link').trigger('click')
    expect(requestRescue).toHaveBeenCalledWith(expect.objectContaining({id:'yogurt'}))
  })

  it('구조 센터는 공용·내 개인칸은 구조하기, 다른 사람 개인칸은 구조 요청으로 표시한다', () => {
    const shared=mount(ItemCard,{props:{item:{id:'shared',name:'대파',zone:'shared',status:'임박',label:'D-1',badges:['임박','내 음식']},rescue:true,editable:true}})
    expect(shared.find('.rescue-link').text()).toBe('구조하기 →')
    expect(shared.findAll('.item-badges span').map(el=>el.text())).toEqual(['내 음식'])
    expect(shared.find('.zone-dot').text()).toContain('공용')
    const personal=mount(ItemCard,{props:{item:{id:'private',name:'요거트',zone:'personal',status:'임박',label:'D-1'},rescue:true,editable:false,rescueOwner:false}})
    expect(personal.find('.rescue-link').text()).toBe('구조 요청 →')
    expect(personal.find('.zone-dot').text()).toContain('개인')
    const ownerPersonal=mount(ItemCard,{props:{item:{id:'own-private',name:'아이스크림',zone:'personal',status:'임박',label:'D-1'},rescue:true,editable:true,rescueOwner:true}})
    expect(ownerPersonal.find('.rescue-link').text()).toBe('구조하기 →')
    shared.unmount();personal.unmount();ownerPersonal.unmount()
  })

  it('다른 대원의 개인칸 재료는 요청이 저장되고 소유자 승인 대기로 표시된다', async () => {
    const item={id:'private-food',name:'요거트',zone:'personal',ownerId:'another-user',ownerName:'사용자1',status:'임박'}
    store.user={uid:'test-user',displayName:'사용자2'}
    store.fridge={id:'fridge-1',name:'테스트 냉장고'}
    store.items=[item]
    vi.spyOn(RescueRepository.prototype,'save').mockResolvedValue()
    vi.spyOn(store,'activity').mockImplementation(()=>{})
    vi.spyOn(store,'notify')
    await store.requestRescue(item)
    expect(store.requests[0]).toMatchObject({itemId:'private-food',itemOwnerId:'another-user',requesterId:'test-user',status:'pending'})
    expect(store.notify).toHaveBeenCalledWith('식재료 주인에게 구조 요청을 보냈어요.')
  })

  it('공용칸 구조는 요청과 식재료 완료를 즉시 처리한다', async () => {
    const item={id:'shared-food',name:'대파',zone:'shared',ownerId:'another-user',ownerName:'사용자1',status:'임박'}
    store.user={uid:'test-user',displayName:'사용자2'}
    store.fridge={id:'fridge-1',name:'테스트 냉장고'}
    store.items=[item]
    const save=vi.spyOn(RescueRepository.prototype,'save').mockResolvedValue()
    vi.spyOn(store,'activity').mockImplementation(()=>{})
    vi.spyOn(store,'notify')
    await store.requestRescue(item)
    expect(store.requests[0]).toMatchObject({status:'approved',resolvedBy:'test-user'})
    expect(item.status).toBe('구조')
    expect(save).toHaveBeenCalledWith(expect.objectContaining({status:'approved',resolvedBy:'test-user'}),'fridge-1',expect.objectContaining({completeItem:true}))
    expect(store.notify).toHaveBeenCalledWith('공용칸 식재료를 바로 구조했어요. 요청자에게 10점이 반영돼요.')
  })

  it('개인칸 소유자는 바로 구조하고 다른 대원은 소유자에게 요청한다', async () => {
    const ownItem={id:'own-private',name:'요거트',zone:'personal',ownerId:'test-user',status:'임박'}
    store.user={uid:'test-user',displayName:'사용자1'}
    store.fridge={id:'fridge-1',name:'테스트 냉장고'}
    store.items=[ownItem]
    const save=vi.spyOn(RescueRepository.prototype,'save').mockResolvedValue()
    vi.spyOn(store,'activity').mockImplementation(()=>{})
    await store.requestRescue(ownItem)
    expect(store.requests[0]).toMatchObject({requesterId:'test-user',itemOwnerId:'test-user',status:'approved',resolvedBy:'test-user'})
    expect(ownItem.status).toBe('구조')
    expect(save).toHaveBeenCalledWith(expect.objectContaining({status:'approved'}),'fridge-1',expect.objectContaining({completeItem:true}))

    const otherItem={id:'other-private',name:'우유',zone:'personal',ownerId:'owner',status:'임박'}
    store.user={uid:'helper',displayName:'사용자2'}
    store.items=[otherItem]
    await store.requestRescue(otherItem)
    expect(store.requests[0]).toMatchObject({itemId:'other-private',requesterId:'helper',status:'pending'})
  })

  it('구조 승인 결과를 먼저 화면에 반영하고 저장 실패 시 원래 상태로 되돌린다', async () => {
    const item={id:'requested-milk',name:'우유',zone:'personal',ownerId:'owner-user',status:'임박'}
    const request={itemId:item.id,itemName:item.name,itemOwnerId:'test-user',requesterId:'owner-user',status:'pending'}
    store.user={uid:'test-user',displayName:'소유자'}
    store.fridge={id:'fridge-1',name:'테스트 냉장고'}
    store.items=[item];store.requests=[request]
    let rejectWrite
    const resolve=vi.spyOn(RescueRepository.prototype,'resolve').mockImplementation(()=>new Promise((_,reject)=>{rejectWrite=reject}))
    vi.spyOn(store,'notify')

    const action=store.resolveRequest(request,true)
    expect(request.status).toBe('approved')
    expect(item.status).toBe('구조')
    expect(resolve.mock.calls[0][3]).toMatchObject({status:'임박'})
    rejectWrite(new Error('write failed'))
    await action
    expect(request.status).toBe('pending')
    expect(item.status).toBe('임박')
  })

  it('식재료 수정은 저장 후 전체 데이터를 다시 읽지 않는다', async () => {
    const item={id:'milk',name:'새 우유',qty:2,status:'보관'}
    store.fridge={id:'fridge-1',name:'테스트 냉장고'}
    store.items=[{id:'milk',name:'우유',qty:1,status:'보관'}]
    vi.spyOn(fridgeService,'update').mockResolvedValue(item)
    const refresh=vi.spyOn(store,'refresh').mockResolvedValue()
    vi.spyOn(store,'activity').mockImplementation(()=>{})
    await store.updateItem(item)
    expect(refresh).not.toHaveBeenCalled()
    expect(store.items[0]).toMatchObject(item)
  })
})
