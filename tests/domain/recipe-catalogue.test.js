import { describe, expect, it } from 'vitest'
import recipes from '../../src/data/recipes.json'

describe('레시피 안내 데이터', () => {
  it('모든 레시피 보기 버튼에 표시할 재료와 조리 순서가 있다', () => {
    expect(recipes.length).toBeGreaterThan(0)
    for (const recipe of recipes) {
      expect(recipe.name).toBeTruthy()
      expect(recipe.time).toBeTruthy()
      expect(recipe.match.length).toBeGreaterThan(0)
      expect(recipe.steps.length).toBeGreaterThanOrEqual(2)
      expect(recipe.steps.every((step) => step.trim().length > 0)).toBe(true)
    }
  })
})
