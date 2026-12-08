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
})
