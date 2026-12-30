import { afterEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { useLeavePage } from './useLeavePage'

let leave: () => Promise<void>
let refuse = false
const Page = defineComponent({ setup() { leave = useLeavePage('catalogue'); return () => h('p') } })

async function setup() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/catalogue', name: 'catalogue', component: { render: () => null } },
      { path: '/fusion', name: 'fusion', component: Page, beforeEnter: () => true },
    ],
  })
  router.beforeEach((to) => !(refuse && to.name === 'catalogue'))
  await router.push('/fusion?type=medoc')
  mount({ render: () => h(RouterView) }, { global: { plugins: [router] } })
  await flushPromises()
  return router
}
afterEach(() => { refuse = false; vi.restoreAllMocks() })

it('repart encore après un changement d’adresse dans la page (fusion faite, rubrique changée)', async () => {
  const router = await setup()
  await router.push('/fusion?type=medoc&ids=a,b')
  await router.replace('/fusion?type=medoc')
  await leave()
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('catalogue')
})

it('repart encore après un départ refusé', async () => {
  const router = await setup()
  refuse = true
  await leave()
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('fusion')
  refuse = false
  await leave()
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('catalogue')
})

it('un double appui ne part qu’une fois', async () => {
  const router = await setup()
  const replace = vi.spyOn(router, 'replace')
  await Promise.all([leave(), leave()])
  expect(replace).toHaveBeenCalledTimes(1)
})
