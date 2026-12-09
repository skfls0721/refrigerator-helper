import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('../../src/firebase', () => ({ auth: null, db: null, firebaseEnabled: false }))
import { useAppStore } from '../../src/stores/app'

describe('문서 상태 기반 알림', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('가입 신청, 구조 요청, 처리 결과를 냉장고 문서 상태에서 구성한다', () => {
    const store = useAppStore()
    store.user = { uid: 'me' }
    store.myJoinRequests = [
      { fid: 'f1', fridgeName: '가족 냉장고', status: 'pending', requestedAt: 10 },
      { fid: 'f2', fridgeName: '친구 냉장고', status: 'rejected', requestedAt: 20 },
    ]
    store.selectedFridgeId = 'f1'
    store.joinRequests = [{ uid: 'new-member', displayName: '새 대원', status: 'pending', requestedAt: 30 }]
    store.requests = [
      { itemId: 'in', itemName: '우유', itemOwnerId: 'me', requester: '준호', status: 'pending', createdAt: 40 },
      { itemId: 'out', itemName: '대파', requesterId: 'me', status: 'approved', createdAt: 50 },
    ]

    expect(store.notifications.map(row => row.title)).toEqual([
      '구조 요청이 승인됐어요',
      '우유 구조 요청',
      '새 대원님의 가입 신청',
      '가입 신청이 거절됐어요',
      '가입 신청 승인 대기 중',
    ])
    expect(store.notifications[0].target).toBe('/fridge/f1/rescue')
    expect(store.notifications[4].target).toBe('/fridges')
  })

  it('계정 상태를 초기화하면 이전 냉장고 선택·토스트·오류 상태를 지운다', async () => {
    vi.useFakeTimers()
    const store = useAppStore()
    localStorage.setItem('fridge-rescue-last-fridge', 'previous-account-fridge')
    store.notificationsOpen = true
    store.activeNav = 'settings'
    store.shoppingBusy = true
    store.fatalError = true
    const retry = vi.fn()
    store.notifyWithRetry('이전 계정 안내', retry)
    store.resetAccountState()
    expect(localStorage.getItem('fridge-rescue-last-fridge')).toBeNull()
    expect(store.notificationsOpen).toBe(false)
    expect(store.activeNav).toBe('overview')
    expect(store.shoppingBusy).toBe(false)
    expect(store.fatalError).toBe(false)
    expect(store.toast).toBe('')
    expect(store.retryAvailable).toBe(false)
    await store.retryLast()
    expect(retry).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('저장 실패 알림의 재시도 동작을 한 번만 실행한다', async () => {
    vi.useFakeTimers()
    const store = useAppStore(), retry = vi.fn().mockResolvedValue(true)
    store.notifyWithRetry('저장에 실패했어요.', retry)
    expect(store.retryAvailable).toBe(true)
    await store.retryLast()
    expect(retry).toHaveBeenCalledTimes(1)
    expect(store.retryAvailable).toBe(false)
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
  })

  it('장보기 저장은 중복 클릭을 막고 같은 재시도 ID를 한 줄로 유지한다', async () => {
    localStorage.clear()
    const store = useAppStore()
    store.fridge = { id: 'fridge-1' }
    store.user = { uid: 'member', displayName: '준호' }
    await Promise.all([store.addShopping('우유', 'shopping-1'), store.addShopping('우유', 'shopping-1')])
    expect(store.shopping).toHaveLength(1)
    expect(store.shopping[0].id).toBe('shopping-1')
  })

  it('권한·네트워크·인덱스 오류에 서로 다른 안내를 제공한다', () => {
    const store = useAppStore()
    expect(store.errorMessage({ code: 'permission-denied' })).toContain('권한')
    expect(store.errorMessage({ code: 'unavailable' })).toContain('네트워크')
    expect(store.errorMessage({ code: 'failed-precondition' })).toContain('인덱스')
  })
})
