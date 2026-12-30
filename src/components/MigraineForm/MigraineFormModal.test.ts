import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import MigraineFormModal from './MigraineFormModal.vue'
import { useMigrainesStore } from '../../stores/migraines'
import { useToastStore } from '../../stores/toast'
import { emptyDraft } from './draft'

let wrapper: VueWrapper
const button = (label: string) => wrapper.findAll('.modal-actions button').find((b) => b.text().includes(label))!
const open = (editId?: string) => {
  wrapper = mount(MigraineFormModal, { props: { editId }, attachTo: document.body })
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  Element.prototype.scrollIntoView = vi.fn()
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
})
afterEach(() => wrapper.unmount())

describe('MigraineFormModal', () => {
  it('un parcours complet, même rapide, ne crée qu’une crise', async () => {
    open()
    for (let i = 0; i < 7; i++) await button('Suiv').trigger('click')
    for (let i = 0; i < 3; i++) await button('Préc').trigger('click')
    await button('Enregistrer').trigger('click')
    expect(useMigrainesStore().migraines).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(localStorage.getItem('migracount:draft')).toBeNull()
  })

  it('« Enregistrer » dès la première étape crée la crise', async () => {
    open()
    await button('Enregistrer').trigger('click')
    expect(useMigrainesStore().migraines).toHaveLength(1)
  })

  it('fermer sans rien toucher ne crée rien', async () => {
    open()
    await wrapper.find('.close-btn').trigger('click')
    expect(useMigrainesStore().migraines).toHaveLength(0)
    expect(useToastStore().toasts).toHaveLength(0)
  })

  it('« Annuler » dès la première étape retire la crise déjà enregistrée, « Rétablir » la remet', async () => {
    const store = useMigrainesStore()
    open()
    await button('Suiv').trigger('click')
    expect(store.migraines).toHaveLength(1)
    await button('Préc').trigger('click')
    await button('Annuler').trigger('click')
    expect(store.migraines).toHaveLength(0)
    expect(localStorage.getItem('migracount:draft')).toBeNull()
    expect(wrapper.emitted('close')).toHaveLength(1)

    const toasts = useToastStore()
    toasts.runAction(toasts.toasts[0].id)
    expect(store.migraines).toHaveLength(1)
  })

  it('« Annuler » sans rien avoir saisi ferme sans message', async () => {
    open()
    await button('Annuler').trigger('click')
    expect(useMigrainesStore().migraines).toHaveLength(0)
    expect(useToastStore().toasts).toHaveLength(0)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('« Annuler » n’existe pas en modification', async () => {
    const { id } = useMigrainesStore().save(emptyDraft())
    open(id)
    await wrapper.findAll('[role=tab]')[0].trigger('click')
    expect(button('Annuler')).toBeUndefined()
  })

  it('une étape ouverte depuis le récapitulatif y ramène en un appui', async () => {
    const { id } = useMigrainesStore().save(emptyDraft())
    open(id)
    await wrapper.findAll('.recap-btn')[4].trigger('click')
    expect(wrapper.find('.step-title').text()).toContain('Où')
    await button('Récap').trigger('click')
    expect(wrapper.find('.recap-btn').exists()).toBe(true)
  })

  it('une intensité choisie après un premier enregistrement n’est plus « non notée »', async () => {
    const store = useMigrainesStore()
    open()
    await button('Suiv').trigger('click')
    expect(store.migraines[0].intensiteParDefaut).toBe(true)
    await wrapper.findAll('.intensity-btn')[4].trigger('click')
    await button('Enregistrer').trigger('click')
    expect(store.migraines[0].intensite).toBe(5)
    expect(store.migraines[0].intensiteParDefaut).toBeUndefined()
  })

  it('retaper un symptôme existant le choisit sans créer de double', async () => {
    const { id } = useMigrainesStore().save(emptyDraft())
    open(id)
    await wrapper.findAll('[role=tab]')[3].trigger('click')
    for (let i = 0; i < 2; i++) {
      await wrapper.find('.add-input').setValue('nausee')
      await wrapper.find('.add-form').trigger('submit')
    }
    await button('Enregistrer').trigger('click')
    expect(useMigrainesStore().getById(id)!.symptomes.map((s) => s.nom)).toEqual(['Nausée'])
  })

  it.each(['croix', 'Échap', 'démontage'])('une correction immédiatement suivie de la fermeture (%s) est gardée', async (how) => {
    const store = useMigrainesStore()
    const { id } = store.save({ ...emptyDraft(), zone: 'gauche' })
    open(id)
    await wrapper.findAll('[role=tab]')[4].trigger('click')
    await wrapper.findAll('.zone-btn').find((b) => b.text() === 'Droite')!.trigger('click')
    if (how === 'croix') await wrapper.find('.close-btn').trigger('click')
    else if (how === 'Échap') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    else wrapper.unmount()
    expect(store.getById(id)!.zone).toBe('droite')

    const before = store.getById(id)!.updatedAt
    await new Promise((r) => setTimeout(r, 5))
    const toasts = useToastStore()
    toasts.runAction(toasts.toasts[0].id)
    expect(store.getById(id)!.zone).toBe('gauche')
    expect(store.getById(id)!.updatedAt > before).toBe(true)
  })
})
