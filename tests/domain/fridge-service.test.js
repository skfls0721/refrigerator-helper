import { describe, expect, it, vi } from 'vitest'
import { FridgeService } from '../../src/services/FridgeService'

describe('FridgeService item status transitions', () => {
  it('saves a valid active-to-terminal transition without using the edit path', async () => {
    const repository = { save: vi.fn(async item => item) }
    const service = new FridgeService(repository)
    const item = { id: 'carrot', name: '당근', status: '소비', closedAt: 1234 }

    await expect(service.close(item, '보관', 'fridge-1')).resolves.toMatchObject({
      id: 'carrot',
      status: '소비',
      closedAt: 1234,
    })
    expect(repository.save).toHaveBeenCalledWith(item, 'fridge-1')
  })

  it('rejects terminal-to-terminal transitions', async () => {
    const repository = { save: vi.fn() }
    const service = new FridgeService(repository)

    await expect(service.close({ status: '폐기' }, '소비', 'fridge-1')).rejects.toThrow('종료된 품목')
    expect(repository.save).not.toHaveBeenCalled()
  })
})
