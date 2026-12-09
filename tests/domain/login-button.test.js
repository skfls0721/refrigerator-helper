// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import router from '../../src/router'
import { useAppStore } from '../../src/stores/app'
import { communityService } from '../../src/services/CommunityService'
import CommunityView from '../../src/views/CommunityView.vue'

describe('광장 로그인 버튼', () => {
  let wrapper

  beforeEach(async () => {
    localStorage.clear()
    setActivePinia(createPinia())
    const store = useAppStore()
    store.ready = true
    store.user = null
    window.__appStore = store
    window.__authReady = Promise.resolve()
    vi.spyOn(communityService, 'list').mockResolvedValue({ posts: [], nextCursor: null })
    await router.push('/community')
    await router.isReady()
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
  })

  it('로그인 버튼을 누르면 로그인 화면으로 이동한다', async () => {
    wrapper = mount(CommunityView, { global: { plugins: [router] } })
    const loginButton = wrapper.find('.community-header-actions .button')

    expect(loginButton.text()).toBe('로그인')
    await loginButton.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/login')
  })
})
