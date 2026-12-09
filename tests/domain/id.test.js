import { describe, expect, it, vi } from 'vitest'
import { createId, secureRandomBytes } from '../../src/domain/id'

describe('브라우저 호환 ID 생성',()=>{
 it('randomUUID가 없으면 getRandomValues로 UUID를 만든다',()=>{
  const cryptoApi={getRandomValues:vi.fn(bytes=>bytes.fill(1))}
  const id=createId(cryptoApi)
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  expect(cryptoApi.getRandomValues).toHaveBeenCalledOnce()
 })

 it('보안 초대 코드용 난수는 안전한 API가 없으면 생성하지 않는다',()=>{
  expect(()=>secureRandomBytes(6,null)).toThrow('안전한 난수 생성이 지원되지 않아요.')
 })

 it('암호 API가 없는 환경에서도 일반 문서 ID는 서로 다르게 만든다',()=>{
  expect(createId(null)).not.toBe(createId(null))
 })
})
