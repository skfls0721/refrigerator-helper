// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'

vi.mock('../../src/firebase', () => ({
  auth: null,
  db: null,
  demoEnabled: false,
  firebaseConfigurationError: false,
  firebaseEnabled: false,
}))

import App from '../../src/App.vue'
import router from '../../src/router'
import { useAppStore } from '../../src/stores/app'

describe('연결 상태 안내', () => {
  beforeEach(async () => {
    localStorage.clear()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    setActivePinia(createPinia())
    const store = useAppStore()
    store.ready = true
    store.membershipStatus = 'none'
    window.__appStore = store
    window.__authReady = Promise.resolve()
    await router.push('/login')
  })

  it('오프라인 이벤트에서 배너를 보이고 연결 복구 이벤트에서 숨긴다', async () => {
    const wrapper = mount(App, { global: { plugins: [router] } })

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    window.dispatchEvent(new Event('offline'))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.offline-banner').text()).toContain('인터넷 연결이 끊겼어요')

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    window.dispatchEvent(new Event('online'))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.offline-banner').exists()).toBe(false)

    wrapper.unmount()
  })

  it('냉장고 화면에서 로그아웃하면 오래된 멤버십 검사에 가로막히지 않고 로그인으로 돌아간다', async () => {
    const store = useAppStore()
    const membership = { fid: 'fridge-logout', uid: 'owner', role: 'owner', fridgeName: '테스트 냉장고' }
    store.user = { uid: 'owner', email: 'owner@example.test', displayName: '주인' }
    store.memberships = [membership]
    store.membership = membership
    store.selectedFridgeId = membership.fid
    store.fridge = { id: membership.fid, name: membership.fridgeName }
    store.membershipStatus = 'member'
    await router.push(`/fridge/${membership.fid}/overview`)

    const wrapper = mount(App, { global: { plugins: [router] } })
    await flushPromises()

    await store.logout()
    store.captureUnexpectedError()
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/login')
    expect(store.fatalError).toBe(false)
    expect(wrapper.find('.unexpected-error').exists()).toBe(false)
    wrapper.unmount()
  })
})
