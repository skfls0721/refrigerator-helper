import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestore = vi.hoisted(() => ({
  doc: vi.fn((database, ...parts) => ({ path: parts.join('/') })),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  serverTimestamp: vi.fn(() => 'server timestamp'),
}))

vi.mock('../../src/firebase', () => ({ db: {}, firebaseEnabled: true }))
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  collectionGroup: vi.fn(),
  doc: firestore.doc,
  getDoc: firestore.getDoc,
  getDocs: vi.fn(),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  setDoc: firestore.setDoc,
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  writeBatch: vi.fn(),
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
    const request = await new FridgeRepository().submitJoinRequest(
      { uid: 'applicant', displayName: '신청자' },
      'ABC234',
    )

    expect(request).toMatchObject({ fid: 'fridge-1', uid: 'applicant', status: 'pending' })
    expect(firestore.getDoc.mock.calls.map(([reference]) => reference.path)).toEqual([
      'inviteCodes/ABC234',
      'fridges/fridge-1/joinRequests/applicant',
    ])
    expect(firestore.setDoc).toHaveBeenCalledWith(
      { path: 'fridges/fridge-1/joinRequests/applicant' },
      expect.objectContaining({ uid: 'applicant', code: 'ABC234', status: 'pending' }),
    )
  })
})
