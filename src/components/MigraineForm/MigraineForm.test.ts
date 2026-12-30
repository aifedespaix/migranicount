import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import MigraineForm from './MigraineForm.vue'
import { useMigrainesStore } from '../../stores/migraines'
import { useToastStore } from '../../stores/toast'
import { emptyDraft } from './draft'
import { toISODate } from '../../utils/date'

let wrapper: VueWrapper
const button = (label: string) => wrapper.findAll('.task-footer button').find((b) => b.text().includes(label))!
const open = (editId?: string) => {
  wrapper = mount(MigraineForm, { props: { editId }, attachTo: document.body })
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  Element.prototype.scrollIntoView = vi.fn()
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
})
afterEach(() => wrapper.unmount())

describe('MigraineForm', () => {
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
    await wrapper.find('.task-back').trigger('click')
    expect(useMigrainesStore().migraines).toHaveLength(0)
    expect(useToastStore().current).toBeNull()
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
    toasts.runAction(toasts.current!.id)
    expect(store.migraines).toHaveLength(1)
  })

  it('« Annuler » sans rien avoir saisi ferme sans message', async () => {
    open()
    await button('Annuler').trigger('click')
    expect(useMigrainesStore().migraines).toHaveLength(0)
    expect(useToastStore().current).toBeNull()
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
    await wrapper.findAll('.recap-card')[2].trigger('click')
    expect(wrapper.find('.step-title').text()).toContain('Où')
    await button('Récap').trigger('click')
    expect(wrapper.find('.recap-card').exists()).toBe(true)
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

  it('chaque rubrique du récapitulatif, remplie ou vide, ouvre son étape', async () => {
    const vide = useMigrainesStore().save(emptyDraft())
    const tag = [{ id: 't', nom: 'Test' }]
    const pleine = useMigrainesStore().save({
      ...emptyDraft(), symptomes: tag, declencheurs: tag, notes: 'x', medocs: [{ id: 'p', medocId: null, nom: 'Test', heure: '10:00' }],
    })
    for (const [id, selector] of [[vide.id, '.recap-card, .missing-btn'], [pleine.id, '.recap-card']]) {
      open(id)
      const opened = new Set<string>()
      for (let i = 0; i < 7; i++) {
        await wrapper.findAll(selector)[i].trigger('click')
        opened.add(wrapper.find('.step-title').text())
        await button('Récap').trigger('click')
      }
      expect(opened.size).toBe(7)
      wrapper.unmount()
    }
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

  it.each(['retour', 'démontage'])('une correction immédiatement suivie de la fermeture (%s) est gardée', async (how) => {
    const store = useMigrainesStore()
    const { id } = store.save({ ...emptyDraft(), zone: 'gauche' })
    open(id)
    await wrapper.findAll('[role=tab]')[4].trigger('click')
    await wrapper.findAll('.zone-btn').find((b) => b.text() === 'Droite')!.trigger('click')
    if (how === 'retour') await wrapper.find('.task-back').trigger('click')
    else wrapper.unmount()
    expect(store.getById(id)!.zone).toBe('droite')

    const before = store.getById(id)!.updatedAt
    await new Promise((r) => setTimeout(r, 5))
    const toasts = useToastStore()
    toasts.runAction(toasts.current!.id)
    expect(store.getById(id)!.zone).toBe('gauche')
    expect(store.getById(id)!.updatedAt > before).toBe(true)
  })

  describe('crise de plusieurs jours', () => {
    const ago = (days: number) => toISODate(new Date(Date.now() - days * 86_400_000))
    const tabs = () => wrapper.findAll('[role=tab]').map((t) => t.text())
    const click = (selector: string, text: string) => wrapper.findAll(selector).find((b) => b.text().includes(text))!.trigger('click')

    it('une crise du jour garde le formulaire habituel', async () => {
      const { id } = useMigrainesStore().save({ ...emptyDraft(), heureDebut: '00:00', heureFin: '00:01' })
      open(id)
      await wrapper.findAll('[role=tab]')[0].trigger('click')
      expect(wrapper.text()).not.toContain('Plus de 24 h')
      expect(tabs()).toHaveLength(8)
    })

    it('« Plus de 24 h » ouvre l’évolution, un symptôme se limite à deux moments', async () => {
      const store = useMigrainesStore()
      const { id } = store.save({ ...emptyDraft(), date: ago(5), heureDebut: '08:00', heureFin: '20:00' })
      open(id)
      await wrapper.findAll('[role=tab]')[0].trigger('click')
      await click('.long-pill', 'Plus de 24 h')
      expect(tabs()).toHaveLength(7)
      await wrapper.findAll('[role=tab]')[1].trigger('click')
      await click('.tag-btn', 'Nausée')
      await click('.evo-choice button', 'À certains moments')
      const cells = () => wrapper.findAll('.evo-card .strip-cell')
      await cells()[0].trigger('click')
      await cells()[1].trigger('click')
      await wrapper.findAll('.strip-cell')[0].trigger('click')
      await wrapper.findAll('.intensity-btn')[6].trigger('click')
      await wrapper.findAll('.intensity-btn')[8].trigger('click')
      await button('Enregistrer').trigger('click')
      expect(store.getById(id)).toMatchObject({
        dateFin: ago(4), intensite: 9, symptomes: [{ nom: 'Nausée' }],
        evolution: { intensites: { 1: 7, 2: 9 }, symptomes: { 'default-nausee': [1, 2] } },
      })
    })

    it('revenir à « Moins de 24 h » sans avoir rien noté rend le formulaire habituel', async () => {
      const store = useMigrainesStore()
      const { id } = store.save({ ...emptyDraft(), date: ago(5), heureDebut: '08:00', heureFin: '20:00' })
      open(id)
      await wrapper.findAll('[role=tab]')[0].trigger('click')
      await click('.long-pill', 'Plus de 24 h')
      await button('Suiv').trigger('click')
      expect(store.getById(id)!.dateFin).toBe(ago(4))
      await button('Préc').trigger('click')
      await click('.long-pill', 'Moins de 24 h')
      await button('Enregistrer').trigger('click')
      expect(store.getById(id)!.dateFin).toBeUndefined()
      expect(store.getById(id)!.evolution).toBeUndefined()
    })

    it('« Ça a changé ? » garde la première note', async () => {
      const store = useMigrainesStore()
      const { id } = store.save({ ...emptyDraft(), date: ago(2), heureDebut: '08:00', intensite: 6, intensiteParDefaut: undefined })
      open(id)
      await wrapper.findAll('[role=tab]')[1].trigger('click')
      await wrapper.find('.evolve').trigger('click')
      expect(wrapper.find('.step-title').text()).toContain('évolué')
      await wrapper.findAll('.intensity-btn')[8].trigger('click')
      await button('Enregistrer').trigger('click')
      const saved = store.getById(id)!
      expect(saved.intensite).toBe(9)
      expect(saved.evolution!.intensites['1']).toBe(6)
      expect(Object.keys(saved.evolution!.intensites)).toHaveLength(2)
    })
  })
})
