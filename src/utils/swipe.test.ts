import { describe, expect, it } from 'vitest'
import { canScrollHorizontally, gestureAxis, shouldChangePage } from './swipe'

describe('gestureAxis', () => {
  it('attend un déplacement suffisant', () => {
    expect(gestureAxis(6, 4)).toBeNull()
  })
  it("laisse défiler la page quand le geste est vertical ou en diagonale", () => {
    expect(gestureAxis(4, 30)).toBe('y')
    expect(gestureAxis(20, 20)).toBe('y')
  })
  it('reconnaît un balayage horizontal', () => {
    expect(gestureAxis(-30, 8)).toBe('x')
  })
})

describe('shouldChangePage', () => {
  it('change de page après un long glissement', () => {
    expect(shouldChangePage(-0.4, 0)).toBe(true)
  })
  it('change de page sur un geste court mais vif', () => {
    expect(shouldChangePage(0.08, 0.6)).toBe(true)
  })
  it('revient en place si le geste est court et lent', () => {
    expect(shouldChangePage(0.1, 0.05)).toBe(false)
  })
  it('annule si le doigt repart en arrière', () => {
    expect(shouldChangePage(-0.5, 0.6)).toBe(false)
  })
})

describe('canScrollHorizontally', () => {
  function scroller(scrollLeft: number) {
    const root = document.createElement('div')
    const box = document.createElement('div')
    const child = document.createElement('span')
    box.style.overflowX = 'auto'
    box.append(child)
    root.append(box)
    document.body.append(root)
    Object.defineProperties(box, {
      scrollWidth: { value: 300 },
      clientWidth: { value: 100 },
      scrollLeft: { value: scrollLeft },
    })
    return { root, child }
  }
  it('laisse la zone défiler tant qu\'elle le peut', () => {
    const { root, child } = scroller(50)
    expect(canScrollHorizontally(child, root, -20)).toBe(true)
    expect(canScrollHorizontally(child, root, 20)).toBe(true)
  })
  it('rend la main une fois au bout', () => {
    const { root, child } = scroller(200)
    expect(canScrollHorizontally(child, root, -20)).toBe(false)
    expect(canScrollHorizontally(child, root, 20)).toBe(true)
  })
})
