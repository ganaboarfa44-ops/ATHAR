/**
 * Home page on phones, in English (LTR) and Arabic (RTL):
 *   - the "ATHAR at a glance" tiles stay inside their card, in two equal columns
 *   - the English hero eyebrow pill stays on one line at 375px
 * Runs against the production build.
 */
export const name = 'Home: mobile layout (stats grid, hero eyebrow)'

const TOLERANCE = 0.5 // px, for sub-pixel rounding

export default async function homeMobileLayoutSuite({ page, check }) {
  const { ev, go, viewport } = page
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  const openHome = async (lang, width) => {
    await viewport(width, 844, true)
    await go('/')
    await ev(`localStorage.setItem('athar.language', '${lang}')`)
    await go('/')
    await ev('document.fonts.ready.then(() => true)')
    await wait(100)
  }

  /** Card inner box, tile boxes, column widths and number overflow. */
  const statsLayout = () =>
    ev(`(()=>{
      const card = document.querySelector('.stats__card')
      const cs = getComputedStyle(card)
      const c = card.getBoundingClientRect()
      const inner = { left: c.left + parseFloat(cs.paddingLeft), right: c.right - parseFloat(cs.paddingRight) }
      const tiles = [...document.querySelectorAll('.stats__grid .stat')].map((tile) => {
        const r = tile.getBoundingClientRect()
        const value = tile.querySelector('.stat__value')
        const range = document.createRange()
        range.selectNodeContents(value)
        return { left: r.left, right: r.right, top: r.top, width: r.width, textWidth: range.getBoundingClientRect().width, valueWidth: value.getBoundingClientRect().width }
      })
      const columns = getComputedStyle(document.querySelector('.stats__grid')).gridTemplateColumns.split(' ').map(parseFloat)
      return { inner, tiles, columns, docWidth: document.documentElement.scrollWidth, viewport: innerWidth }
    })()`)

  for (const width of [390, 412]) {
    for (const lang of ['en', 'ar']) {
      await openHome(lang, width)
      const layout = await statsLayout()
      const label = `${lang.toUpperCase()} ${width}px`
      const outside = layout.tiles.filter((t) => t.left < layout.inner.left - TOLERANCE || t.right > layout.inner.right + TOLERANCE)
      check(`${label}: stats tiles stay within their card`, layout.tiles.length === 4 && outside.length === 0, JSON.stringify({ inner: layout.inner, outside }))
      check(`${label}: two stats columns`, layout.columns.length === 2, JSON.stringify(layout.columns))
      check(
        `${label}: stats columns have equal widths`,
        Math.abs(layout.columns[0] - layout.columns[1]) < TOLERANCE &&
          Math.max(...layout.tiles.map((t) => t.width)) - Math.min(...layout.tiles.map((t) => t.width)) < TOLERANCE,
        JSON.stringify(layout.columns),
      )
      check(`${label}: stat numbers fit inside their tiles`, layout.tiles.every((t) => t.textWidth <= t.valueWidth + TOLERANCE), JSON.stringify(layout.tiles.map((t) => [t.textWidth, t.valueWidth])))
      check(`${label}: no horizontal overflow`, layout.docWidth <= layout.viewport)
    }
  }

  // RTL keeps the mirrored order: the first tile sits on the right in Arabic, on the left in English.
  await openHome('ar', 390)
  const ar = await statsLayout()
  check('AR 390px: first stats tile is on the right (RTL order)', ar.tiles[0].left > ar.tiles[1].left && Math.abs(ar.tiles[0].top - ar.tiles[1].top) < TOLERANCE)
  await openHome('en', 390)
  const en = await statsLayout()
  check('EN 390px: first stats tile is on the left (LTR order)', en.tiles[0].left < en.tiles[1].left && Math.abs(en.tiles[0].top - en.tiles[1].top) < TOLERANCE)

  // English hero eyebrow: one line (no taller than a single line of its own text).
  const eyebrow = () =>
    ev(`(()=>{const p=document.querySelector('.hero .eyebrow--pill');const r=document.createRange();r.selectNodeContents([...p.childNodes].find(n=>n.nodeType===3));const lines=new Set([...r.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.top)));const b=p.getBoundingClientRect();return {lines:lines.size,height:b.height,left:b.left,right:b.right,font:getComputedStyle(p).fontSize}})()`)
  for (const width of [375, 390]) {
    await openHome('en', width)
    const pill = await eyebrow()
    check(`EN ${width}px: hero eyebrow on one line`, pill.lines === 1 && pill.height < 40, JSON.stringify(pill))
    check(`EN ${width}px: hero eyebrow within the screen`, pill.left >= 0 && pill.right <= width, JSON.stringify(pill))
  }

  // The narrow-screen eyebrow tweak is English-only and phone-only.
  await openHome('ar', 375)
  check('AR 375px: hero eyebrow keeps its size', (await eyebrow()).font === '14.4px', (await eyebrow()).font)
  await openHome('en', 1440)
  check('EN desktop: hero eyebrow keeps its size', (await eyebrow()).font === '13px', (await eyebrow()).font)
  check('EN desktop: four stats columns', (await statsLayout()).columns.length === 4)

  await viewport(1440, 900)
  await ev(`localStorage.clear()`)
  check('No console errors/warnings', page.errors.length === 0, page.errors.join(' / '))
}
