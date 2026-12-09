// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import router from '../../src/router'

describe('직접 주소 입력과 공개 라우트 접근', () => {
  beforeEach(async () => {
    localStorage.clear()
    window.__appStore = { ready: true, user: null, memberships: [] }
    window.__authReady = Promise.resolve()
    await router.push('/community')
  })

  it('비로그인 사용자는 보호된 냉장고 주소에서 로그인으로 이동한다', async () => {
    await router.push('/fridge/private-fridge/inventory')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('오래된 데모 로그인 정보가 남아 있어도 실제 로그인하지 않았다면 로그인 화면으로 이동한다', async () => {
    localStorage.setItem('fridge-rescue-user', JSON.stringify({ uid: 'stale-demo-user' }))
    await router.push('/fridges')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('로그인 전에도 공개 광장과 존재하지 않는 주소를 볼 수 있다', async () => {
    await router.push('/community')
    expect(router.currentRoute.value.path).toBe('/community')
    await router.push('/this-page-does-not-exist')
    expect(router.currentRoute.value.path).toBe('/this-page-does-not-exist')
    expect(router.currentRoute.value.matched.at(-1).meta.public).toBe(true)
  })

  it('다른 냉장고 ID를 주소창에 입력하면 내 냉장고 목록으로 돌려보낸다', async () => {
    window.__appStore.user = { uid: 'member' }
    window.__appStore.memberships = [{ fid: 'my-fridge' }]
    await router.push('/fridge/another-fridge/inventory')
    expect(router.currentRoute.value.path).toBe('/fridges')
  })

  it('로그인 화면은 이미 로그인한 사용자에게 다시 보이지 않는다', async () => {
    window.__appStore.user = { uid: 'member' }
    await router.push('/login')
    expect(router.currentRoute.value.path).toBe('/fridges')
  })
})
