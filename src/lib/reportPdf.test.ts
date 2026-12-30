import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import type { Migraine } from '../types/migraine'
import { buildReport } from '../utils/report'
import type { ReportOptions } from '../utils/reportOptions'
import { buildReportPdf } from './reportPdf'

const options: ReportOptions = {
  months: 3, from: '', questions: '', showName: false, name: '',
  sections: { essentiel: true, medicaments: true, traitement: true, calendrier: true, symptomes: true, declencheurs: false, notes: false },
}
const crises = Array.from({ length: 24 }, (_, i): Migraine => ({
  id: `m${i}`, date: `2026-1${i % 3}-${String(i + 1).padStart(2, '0')}`, heureDebut: '08:00', heureFin: '12:00',
  medocs: [{ id: `p${i}`, medocId: null, nom: `Médicament ${i % 7} (Marque)`, heure: '08:10' }],
  intensite: 6, avortee: false, symptomes: [{ id: 's', nom: 'Nausée 🤢' }], zone: 'droite', declencheurs: [],
  notes: 'Nuit courte 😴 → réveil « difficile », cœur ≥ 100 '.repeat(6), createdAt: '', updatedAt: '',
}))
const report = buildReport(crises, [], 3, new Date(2026, 11, 30))!
const pages = async (o: Partial<ReportOptions>) =>
  (await PDFDocument.load(await buildReportPdf(report, { ...options, ...o }))).getPageCount()

describe('buildReportPdf', () => {
  it('tient sur une page sans les notes, même avec beaucoup de médicaments', async () => {
    expect(await pages({})).toBe(1)
  })
  it('tient aussi sur une page sur plusieurs années', async () => {
    const old = [2023, 2024, 2025].flatMap((y) => crises.map((c) => ({ ...c, id: `${c.id}-${y}`, date: `${y}${c.date.slice(4)}` })))
    for (const from of ['2024-10-10', '2023-10-01']) {
      const long = buildReport([...old, ...crises], [], { from }, new Date(2026, 11, 30))!
      expect((await PDFDocument.load(await buildReportPdf(long, options))).getPageCount()).toBe(1)
    }
  })
  it('accepte emoji, symboles et mot sans fin, et continue sur une autre page', async () => {
    const o = { questions: `😀\n${'a'.repeat(700)}`, showName: true, name: 'Łukasz 🙂', sections: { ...options.sections, notes: true } }
    expect(await pages(o)).toBeGreaterThan(1)
  })
})
