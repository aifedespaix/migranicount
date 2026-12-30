import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import {
  countList, countsText, figures, LIMIT_NOTE, periodText, reliefText, shortDate, treatmentText, type Report,
} from '../utils/report'
import type { ReportOptions } from '../utils/reportOptions'
import { toISODate } from '../utils/date'
import { capitalizeFirstLetter } from '../utils/text'

// Chargé seulement depuis la page du bilan : le générateur de PDF ne pèse pas sur le reste de l'appli.

const W = 595.28
const H = 841.89
const MX = 40
const MY = 36
const CW = W - 2 * MX

const INK = rgb(0.16, 0.14, 0.2)
const MUTED = rgb(0.38, 0.35, 0.42)
const LINE = rgb(0.83, 0.81, 0.87)
const EMPTY = rgb(0.95, 0.94, 0.965)
const ACCENT = rgb(0.545, 0.36, 0.965)
const WHITE = rgb(1, 1, 1)
/** Une teinte, du clair au foncé : lisible aussi en noir et blanc. */
const LEVELS = [EMPTY, rgb(0.866, 0.815, 0.984), rgb(0.647, 0.52, 0.933), rgb(0.357, 0.17, 0.74), rgb(0.8, 0.8, 0.8)]

export async function buildReportPdf(r: Report, o: ReportOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const known = new Set(regular.getCharacterSet())
  /** Les polices standard n'ont que l'alphabet latin : un emoji ferait échouer tout le document. */
  const clean = (s: string) =>
    [...s.replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/\s+/g, ' ')].filter((c) => known.has(c.codePointAt(0)!)).join('')

  doc.setTitle('Bilan migraine')
  doc.setLanguage('fr-FR')
  doc.setCreator('Migracount')

  let page: PDFPage = doc.addPage([W, H])
  let y = H - MY

  const width = (s: string, size: number, font: PDFFont = regular) => font.widthOfTextAtSize(clean(s), size)
  const text = (s: string, x: number, yy: number, size = 9, font: PDFFont = regular, color = INK) =>
    page.drawText(clean(s), { x, y: yy, size, font, color })

  function wrap(s: string, max: number, size: number, font: PDFFont = regular): string[] {
    const lines: string[] = []
    let line = ''
    for (let word of clean(s).split(' ')) {
      // Un mot plus large que la colonne est coupé.
      while (font.widthOfTextAtSize(word, size) > max) {
        let n = word.length - 1
        while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > max) n--
        if (line) { lines.push(line); line = '' }
        lines.push(word.slice(0, n))
        word = word.slice(n)
      }
      const next = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(next, size) > max) { lines.push(line); line = word } else line = next
    }
    if (line) lines.push(line)
    return lines
  }
  function ensure(height: number) {
    if (y - height >= MY + 22) return
    page = doc.addPage([W, H])
    y = H - MY
  }
  /** Paragraphe à partir de `top` ; renvoie la hauteur utilisée. */
  function block(s: string, x: number, top: number, max: number, size = 9, font: PDFFont = regular, color = INK): number {
    const lines = wrap(s, max, size, font)
    lines.forEach((l, i) => text(l, x, top - size - i * size * 1.35, size, font, color))
    return lines.length * size * 1.35
  }
  /** Paragraphe dans le flux, qui peut continuer sur une autre page. */
  function flow(s: string, size = 9, color = INK) {
    for (const l of wrap(s, CW, size)) {
      ensure(size * 1.35)
      text(l, MX, y - size, size, regular, color)
      y -= size * 1.35
    }
  }
  function heading(s: string, needed: number, x = MX, move = true) {
    if (move) { ensure(needed + 20); y -= 4 }
    text(s, x, y - 10, 10.5, bold)
    if (move) y -= 18
  }
  const gap = (n = 9) => { y -= n }

  // ─── En-tête ───────────────────────────────────────────────────────────────
  const edited = shortDate(toISODate(new Date()))
  text('Bilan migraine', MX, y - 17, 18, bold)
  const stamp = `Édité le ${edited}`
  text(stamp, W - MX - width(stamp, 8.5), y - 15, 8.5, regular, MUTED)
  y -= 25
  const name = o.showName ? o.name.trim() : ''
  if (name) { text(name, MX, y - 10, 10.5, bold); y -= 15 }
  y -= block(`${periodText(r)} · ${countsText(r)}${r.startsLate ? ' · début du suivi pendant la période' : ''}`, MX, y, CW, 9.5)
  y -= 5
  page.drawLine({ start: { x: MX, y }, end: { x: W - MX, y }, thickness: 1.4, color: INK })
  gap(6)

  if (o.sections.essentiel) {
    const items = figures(r)
    const g = 6
    const w = (CW - g * (items.length - 1)) / items.length
    const h = 58
    ensure(h)
    items.forEach((f, i) => {
      const x = MX + i * (w + g)
      page.drawRectangle({ x, y: y - h, width: w, height: h, borderColor: LINE, borderWidth: 0.8 })
      text(f.value, x + 7, y - 19, 15, bold)
      const used = block(f.label, x + 7, y - 23, w - 12, 8)
      if (f.detail) block(f.detail, x + 7, y - 24 - used, w - 12, 6.8, regular, MUTED)
    })
    y -= h
    gap()
  }

  if (o.questions.trim()) {
    heading('Mes questions', 14)
    for (const line of o.questions.split('\n').filter((l) => l.trim())) flow(line, 9.5)
    gap()
  }

  // ─── Évolution et traitement de fond, côte à côte ───────────────────────────
  const showChart = o.sections.essentiel && r.chart.length > 1
  const showTreatment = o.sections.traitement
  if (showChart || showTreatment) {
    const half = showChart && showTreatment ? (CW - 22) / 2 : CW
    const texts = r.treatments.slice(0, 3).map(treatmentText)
    const chartHeight = showChart ? 92 : 0
    const textHeight = texts.reduce(
      (sum, t) => sum + wrap(t.title, half, 9, bold).length * 12.2 + wrap(t.text, half, 9).length * 12.2 + 6, 12)
    const height = Math.max(chartHeight, showTreatment ? textHeight : 0)
    ensure(height + 24)
    y -= 4
    const tx = showChart ? MX + half + 22 : MX
    if (showChart) heading('Jours de migraine par mois', 0, MX, false)
    if (showTreatment) heading('Traitement de fond', 0, tx, false)
    y -= 18
    if (showChart) {
      const max = Math.max(1, ...r.chart.map((m) => m.migraineDays))
      const slot = half / r.chart.length
      const bw = Math.min(20, slot * 0.6)
      const base = y - chartHeight + 14
      page.drawLine({ start: { x: MX, y: base }, end: { x: MX + half, y: base }, thickness: 0.6, color: LINE })
      r.chart.forEach((m, i) => {
        const cx = MX + slot * (i + 0.5)
        const h = (m.migraineDays / max) * (chartHeight - 28)
        if (h) page.drawRectangle({ x: cx - bw / 2, y: base, width: bw, height: h, color: m.inPeriod ? ACCENT : LINE })
        const value = `${m.migraineDays}${m.partial ? '*' : ''}`
        text(value, cx - width(value, 8.5, bold) / 2, base + h + 3, 8.5, bold)
        text(m.short, cx - width(m.short, 7.5) / 2, base - 10, 7.5, regular, MUTED)
      })
    }
    if (showTreatment) {
      let ty = y
      if (!texts.length) block('Aucun traitement de fond noté sur la période.', tx, ty, half, 9, regular, MUTED)
      for (const t of texts) {
        ty -= block(t.title, tx, ty, half, 9, bold)
        ty -= block(t.text, tx, ty, half, 9) + 6
      }
    }
    y -= height
    if (showChart && r.chart.some((m) => m.partial)) {
      y -= 2
      text('* mois incomplet', MX, y - 7, 7, regular, MUTED)
      y -= 8
    }
    gap()
  }

  // ─── Médicaments ───────────────────────────────────────────────────────────
  if (o.sections.medicaments) {
    heading('Médicaments de crise, jours de prise par mois', 40)
    if (!r.meds.length) flow('Aucune prise notée pendant une crise sur la période.', 9, MUTED)
    else {
      const months = r.tableMonths
      const nameW = 178
      const monthW = 42
      const limitX = MX + nameW + months.length * monthW
      const reliefX = limitX + 62
      months.forEach((m, i) => text(m.short, MX + nameW + i * monthW, y - 8, 8, regular, MUTED))
      text('Repère', limitX, y - 8, 8, regular, MUTED)
      text('Soulagement, par prise', reliefX, y - 8, 8, regular, MUTED)
      y -= 13
      for (const med of r.meds) {
        const nameLines = wrap(med.nom, nameW - 10, 9)
        const relief = wrap(reliefText(med.relief), W - MX - reliefX, 8.5)
        const h = Math.max(nameLines.length * 12 + 10, relief.length * 11.5) + 6
        ensure(h)
        page.drawLine({ start: { x: MX, y }, end: { x: W - MX, y }, thickness: 0.5, color: LINE })
        nameLines.forEach((l, i) => text(l, MX, y - 12 - i * 12, 9))
        text(med.kind, MX, y - 11 - nameLines.length * 12, 7.5, regular, MUTED)
        med.days.forEach((d, i) => {
          const reached = med.limit !== null && d >= med.limit
          text(`${d} j`, MX + nameW + i * monthW, y - 12, 9, reached ? bold : regular)
        })
        text(med.limit === null ? '-' : `${med.limit} j`, limitX, y - 12, 9)
        relief.forEach((l, i) => text(l, reliefX, y - 12 - i * 11.5, 8.5))
        y -= h
      }
      if (r.otherMeds) flow(`Et ${r.otherMeds} autre${r.otherMeds > 1 ? 's' : ''}, moins souvent.`, 8, MUTED)
      flow(LIMIT_NOTE, 7.5, MUTED)
    }
    gap()
  }

  // ─── Calendrier ────────────────────────────────────────────────────────────
  if (o.sections.calendrier) {
    const g = 16
    const w = (CW - g * 2) / 3
    const cell = w / 7
    const ch = 16
    const weeks = Math.max(...r.calendar.map((c) => Math.ceil((c.offset + c.days.length) / 7)))
    const height = 24 + weeks * ch + 14
    heading('Calendrier', height)
    r.calendar.forEach((c, i) => {
      const x0 = MX + i * (w + g)
      text(c.month.long, x0, y - 9, 8.5, bold)
      ;[...'LMMJVSD'].forEach((d, k) => text(d, x0 + k * cell + cell / 2 - 2.5, y - 20, 6.5, regular, MUTED))
      for (const d of c.days) {
        if (d.outside) continue
        const k = c.offset + d.day - 1
        const x = x0 + (k % 7) * cell
        const top = y - 24 - Math.floor(k / 7) * ch
        page.drawRectangle({ x, y: top - ch + 1.5, width: cell - 1.5, height: ch - 1.5, color: LEVELS[d.level] })
        const color = d.level === 3 ? WHITE : d.level ? INK : MUTED
        text(String(d.day), x + 2, top - 7, 5.5, regular, color)
        const meds = d.meds.join('')
        if (meds) {
          const size = Math.min(7, 7 * ((cell - 4) / Math.max(1, width(meds, 7, bold))))
          text(meds, x + cell - 3.5 - width(meds, size, bold), top - ch + 3.5, size, bold, color)
        }
      }
    })
    y -= 24 + weeks * ch + 4
    let x = MX
    const key = (level: number, label: string) => {
      page.drawRectangle({ x, y: y - 8, width: 7, height: 7, color: LEVELS[level] })
      text(label, x + 10, y - 7.5, 7.5, regular, MUTED)
      x += 16 + width(label, 7.5)
    }
    text('Intensité', x, y - 7.5, 7.5, regular, MUTED)
    x += width('Intensité', 7.5) + 6
    key(1, '1 à 3')
    key(2, '4 à 6')
    key(3, '7 à 10')
    if (r.calendar.some((c) => c.days.some((d) => d.level === 4))) key(4, 'non notée')
    y -= 11
    if (r.letters.length) flow(r.letters.map((l) => `${l.letter} : ${l.nom}`).join(' · '), 7.5, MUTED)
    gap()
  }

  // ─── Textes ────────────────────────────────────────────────────────────────
  function paragraph(title: string, body: string) {
    heading(title, 14)
    flow(body)
    gap(6)
  }
  if (o.sections.symptomes && (r.symptoms.length || r.zones.length)) {
    const parts = [
      r.symptoms.length && `Symptômes : ${countList(r.symptoms, r.crises)}.`,
      r.zones.length && `Zone : ${countList(r.zones, r.crises)}.`,
    ].filter(Boolean)
    paragraph('Symptômes et zone', parts.join(' '))
  }
  if (o.sections.declencheurs && r.triggers.length)
    paragraph('Déclencheurs notés', `${capitalizeFirstLetter(countList(r.triggers, r.crises))}.`)
  if (r.limits.length) paragraph('À savoir en lisant ce bilan', r.limits.join(' '))
  if (o.sections.notes && r.notes.length) {
    heading('Mes notes', 14)
    for (const n of r.notes) flow(`${shortDate(n.date)} : ${n.text}`, 8.5)
  }

  const pages = doc.getPages()
  pages.forEach((p, i) => {
    const foot = `Noté par la personne concernée dans Migracount, au fil des crises. Ce document ne pose pas de diagnostic.${pages.length > 1 ? `  ${i + 1}/${pages.length}` : ''}`
    p.drawText(clean(foot), { x: MX, y: MY - 12, size: 7, font: regular, color: MUTED })
  })
  return doc.save()
}
