import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestore = vi.hoisted(() => ({
  doc: vi.fn((database, ...parts) => ({ path: parts.join('/') })),
  collection: vi.fn(),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  writeBatch: vi.fn(),
  serverTimestamp: vi.fn(() => 'server timestamp'),
}))

vi.mock('../../src/firebase', () => ({ db: {}, firebaseEnabled: true }))
vi.mock('firebase/firestore', () => ({
  collection: firestore.collection,
  collectionGroup: vi.fn(),
  doc: firestore.doc,
  getDoc: firestore.getDoc,
  getDocs: firestore.getDocs,
  onSnapshot: vi.fn(),
  query: vi.fn(),
  setDoc: firestore.setDoc,
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  writeBatch: firestore.writeBatch,
  where: vi.fn(),
  serverTimestamp: firestore.serverTimestamp,
}))

import { FridgeRepository } from '../../src/repositories/FridgeRepository'

describe('Firebase 냉장고 가입 신청', () => {
  beforeEach(() => {
    firestore.doc.mockClear()
    firestore.getDoc.mockReset().mockImplementation(async reference => {
      if (reference.path === 'inviteCodes/ABC234') {
        return { exists: () => true, data: () => ({ fridgeId: 'fridge-1', fridgeName: '우리집' }) }
      }
      if (reference.path === 'fridges/fridge-1/joinRequests/applicant') {
        return { exists: () => false }
      }
      if (reference.path.includes('/members/')) {
        throw new Error('Missing or insufficient permissions.')
      }
      throw new Error(`Unexpected read: ${reference.path}`)
    })
    firestore.setDoc.mockReset().mockResolvedValue(undefined)
  })

  it('가입 전 members 문서를 읽지 않고 초대 코드로 신청을 저장한다', async () => {
    const repository=new FridgeRepository()
    await repository.prefetchInviteCode('ABC234')
    const request = await repository.submitJoinRequest(
      { uid: 'applicant', displayName: '신청자' },
      'ABC234',
    )

    expect(request).toMatchObject({ fid: 'fridge-1', uid: 'applicant', status: 'pending' })
    expect(firestore.getDoc.mock.calls.map(([reference]) => reference.path)).toEqual([
      'inviteCodes/ABC234',
    ])
    expect(firestore.setDoc).toHaveBeenCalledWith(
      { path: 'fridges/fridge-1/joinRequests/applicant' },
      expect.objectContaining({ uid: 'applicant', code: 'ABC234', status: 'pending' }),
    )
  })

  it('냉장고 삭제 전에 루트 문서와 하위 컬렉션 여섯 개를 병렬 조회한다', async () => {
    let finishFridgeRead
    firestore.getDoc.mockReset().mockReturnValue(new Promise(resolve => { finishFridgeRead = resolve }))
    firestore.getDocs.mockReset().mockResolvedValue({ size: 0, docs: [] })
    const batch = { delete: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) }
    firestore.writeBatch.mockReturnValue(batch)

    const deletion = new FridgeRepository().deleteFridge('fridge-1')
    expect(firestore.getDoc).toHaveBeenCalledWith({ path: 'fridges/fridge-1' })
    expect(firestore.getDocs).toHaveBeenCalledTimes(6)

    finishFridgeRead({ exists: () => true, data: () => ({ inviteCode: 'ABC234' }) })
    await deletion

    expect(batch.delete).toHaveBeenCalledTimes(2)
    expect(batch.commit).toHaveBeenCalledOnce()
  })
})
