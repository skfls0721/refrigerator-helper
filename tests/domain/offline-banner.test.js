// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'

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
})
