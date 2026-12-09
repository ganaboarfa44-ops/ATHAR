/**
 * Home category filter, initiative illustrations, and the absence of
 * demo/sample notices in the interface, in English (LTR) and Arabic (RTL),
 * on desktop and phones. Runs against the production build.
 */
export const name = 'Home: category filter, illustrations, no demo notices'

const CATEGORIES = ['education', 'environment', 'health', 'community']

export default async function homeFeaturesSuite({ page, check, backend }) {
  const { ev, go, viewport, latinIn } = page
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  const setLanguage = (lang) => ev(`localStorage.setItem('athar.language', '${lang}')`)
  const filterButtons = () =>
    ev(`[...document.querySelectorAll('.featured-category-filter__button')].map(b=>({text:b.textContent.trim(),pressed:b.getAttribute('aria-pressed'),type:b.type,left:b.getBoundingClientRect().left}))`)
  const clickFilter = async (index) => {
    await ev(`document.querySelectorAll('.featured-category-filter__button')[${index}].click()`)
    await wait(250)
  }
  const homeCards = () =>
    ev(`[...document.querySelectorAll('#initiatives .cards-grid .card')].map(c=>({id:c.querySelector('.card__action').getAttribute('href').split('/').pop(),tag:[...c.querySelector('.tag').classList].find(x=>x.startsWith('tag--'))}))`)
  const viewAllHref = () => ev(`document.querySelector('#initiatives .section-actions a').getAttribute('href')`)
  const exploreCount = async (category) => {
    await go(`/initiatives?category=${category}`)
    return ev(`document.querySelectorAll('.explore__grid .card').length`)
  }

  await viewport(1440, 900)
  await go('/')
  await ev('localStorage.clear()')
  await setLanguage('en')

  // Expected number of initiatives per category, as Explore shows them.
  const expected = {}
  for (const category of CATEGORIES) expected[category] = await exploreCount(category)

  // ---------- Category filter (English)
  await go('/')
  let buttons = await filterButtons()
  check('Filter: "All" plus one button per category', buttons.length === 5, JSON.stringify(buttons.map((b) => b.text)))
  check('Filter: button labels', JSON.stringify(buttons.map((b) => b.text)) === JSON.stringify(['All', 'Education', 'Environment', 'Health', 'Community Support']), JSON.stringify(buttons.map((b) => b.text)))
  check('Filter: real buttons (type=button)', buttons.every((b) => b.type === 'button'))
  check('Filter: "All" selected by default', buttons[0].pressed === 'true' && buttons.slice(1).every((b) => b.pressed === 'false'))
  check('Filter: labelled group', await ev(`(()=>{const g=document.querySelector('.featured-category-filter__options');return g.getAttribute('role')==='group' && document.getElementById(g.getAttribute('aria-labelledby'))?.textContent.trim()==='Choose a cause to explore'})()`))
  const featured = await homeCards()
  check('Filter: four featured initiatives by default', featured.length === 4, JSON.stringify(featured))

  // ---------- Hero eyebrow and page background (approved design)
  const eyebrowText = () => ev(`document.querySelector('.hero__content > .eyebrow--pill:first-child')?.textContent.trim() ?? null`)
  check('Hero eyebrow shown before the title', (await eyebrowText()) === 'Volunteer & Community Initiatives Platform', await eyebrowText())
  const background = () => ev(`[getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor].join(' | ')`)
  check('Page background is cream', (await background()) === 'rgb(248, 247, 242) | rgb(248, 247, 242)', await background())
  check('Filter: "View all" goes to Explore by default', (await viewAllHref()) === '/initiatives')

  for (const [index, category] of CATEGORIES.entries()) {
    await clickFilter(index + 1)
    buttons = await filterButtons()
    const cards = await homeCards()
    check(`Filter ${category}: only that button is pressed`, buttons.every((b, i) => b.pressed === String(i === index + 1)))
    check(
      `Filter ${category}: shows every ${category} initiative and nothing else`,
      cards.length === expected[category] && cards.length > 0 && cards.every((c) => c.tag === `tag--${category}`),
      `${cards.length} vs ${expected[category]}: ${JSON.stringify(cards)}`,
    )
    check(`Filter ${category}: "View all" keeps the category`, (await viewAllHref()) === `/initiatives?category=${category}`)
  }

  await clickFilter(0)
  check('Filter: "All" restores the featured initiatives', JSON.stringify(await homeCards()) === JSON.stringify(featured))

  // "View all" carries the category into Explore's filter.
  await clickFilter(1)
  await ev('window.__spa = 1')
  await ev(`document.querySelector('#initiatives .section-actions a').click()`)
  await wait(500)
  check(
    'Filter → Explore: arrives with the category selected (no reload)',
    (await page.path()) === '/initiatives?category=education' &&
      (await ev(`document.querySelectorAll('.explore__grid .card').length`)) === expected.education &&
      (await ev('window.__spa')) === 1,
    await page.path(),
  )

  // Keyboard: buttons can be focused and activated with Enter.
  await go('/')
  await ev(`document.querySelectorAll('.featured-category-filter__button')[3].focus()`)
  for (const type of ['keyDown', 'keyUp']) {
    await page.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) })
  }
  await wait(250)
  check('Filter: works from the keyboard', (await filterButtons())[3].pressed === 'true')

  // ---------- Illustrations
  const imagesOk = (scope) =>
    ev(`[...document.querySelectorAll('${scope} img')].every(img=>img.complete && img.naturalWidth>0)`)
  await go('/initiatives')
  const illustrations = await ev(`[...document.querySelectorAll('.explore__grid .card')].map(c=>{const m=c.querySelector('.card__media');const img=m?.querySelector('img.card__illustration');return {category:[...m.classList].find(x=>x.startsWith('card__media--')).replace('card__media--',''),src:img?.getAttribute('src')??null,alt:img?.getAttribute('alt'),hidden:m.getAttribute('aria-hidden'),loaded:Boolean(img&&img.complete&&img.naturalWidth>0)}})`)
  check('Illustrations: every Explore card has one', illustrations.length === 12 && illustrations.every((i) => i.src), JSON.stringify(illustrations))
  check('Illustrations: all loaded (no broken images)', illustrations.every((i) => i.loaded) && (await imagesOk('main')))
  check('Illustrations: decorative (empty alt, hidden from screen readers)', illustrations.every((i) => i.alt === '' && i.hidden === 'true'))
  const byCategory = {}
  for (const i of illustrations) (byCategory[i.category] ??= new Set()).add(i.src)
  check(
    'Illustrations: one distinct image per category',
    CATEGORIES.every((c) => byCategory[c]?.size === 1) && new Set(CATEGORIES.map((c) => [...byCategory[c]][0])).size === 4,
    JSON.stringify(Object.fromEntries(Object.entries(byCategory).map(([k, v]) => [k, [...v]]))),
  )
  check('Illustrations: fill the card image area', await ev(`(()=>{const m=document.querySelector('.explore__grid .card__media');const i=m.querySelector('img');const a=m.getBoundingClientRect(),b=i.getBoundingClientRect();return Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1})()`))
  await go('/initiatives/nile-cleanup')
  check('Illustrations: details page shows the category image', await ev(`(()=>{const i=document.querySelector('.details__visual img.card__illustration');return Boolean(i&&i.complete&&i.naturalWidth>0)})()`))
  check('Illustrations: related initiatives load', await imagesOk('.details__related'))

  // ---------- No demo / sample notices anywhere in the interface
  const DEMO_EN = /\bdemo\b|\bsample\b|for demonstration|demonstration only/i
  const DEMO_AR = /تجريبي|لأغراض العرض|للعرض التجريبي/
  const REMOVED = '.badge--demo, .card__sample, .stats__note, .cta__note, .page-header__note, .details__note'
  const noDemo = async (label) => {
    const body = await ev('document.body.innerText')
    const leftovers = await ev(`document.querySelectorAll('${REMOVED}').length`)
    check(`No demo notice: ${label}`, !DEMO_EN.test(body) && !DEMO_AR.test(body) && leftovers === 0, (body.match(DEMO_EN) || body.match(DEMO_AR) || [leftovers])[0])
  }
  for (const lang of ['en', 'ar']) {
    await setLanguage(lang)
    for (const path of ['/', '/initiatives', '/initiatives/nile-cleanup', '/login', '/register']) {
      await go(path)
      await noDemo(`${lang.toUpperCase()} ${path}`)
    }
  }
  // My Initiatives (logged in through a server session)
  const volunteer = await backend.createUser('Test Volunteer', 'test@example.com')
  await backend.loginAs(volunteer.id)
  for (const lang of ['en', 'ar']) {
    await setLanguage(lang)
    await go('/my-initiatives')
    check(`${lang.toUpperCase()} /my-initiatives opened while logged in`, (await ev('location.pathname')) === '/my-initiatives', await ev('location.pathname'))
    await noDemo(`${lang.toUpperCase()} /my-initiatives`)
  }
  await backend.logout()
  // The password safety warning is kept (it is a security notice, not a demo label).
  await setLanguage('en')
  await go('/register')
  check('Password safety warning still shown', /Never use a real password/.test(await ev(`document.querySelector('.auth__demo').textContent`)))

  // ---------- Arabic + RTL
  await setLanguage('ar')
  await go('/')
  check('AR: hero eyebrow', (await eyebrowText()) === 'منصة التطوع والمبادرات المجتمعية', await eyebrowText())
  // Desktop: the hero text column is start-aligned, i.e. on the right in RTL.
  check('AR desktop: hero eyebrow starts on the right, aligned with the title (RTL)', await ev(`(()=>{const e=document.querySelector('.hero .eyebrow--pill').getBoundingClientRect(),t=document.querySelector('.hero__title').getBoundingClientRect();return Math.abs(e.right-t.right)<2 && e.left>t.left+2})()`))
  buttons = await filterButtons()
  check('AR: filter labels', JSON.stringify(buttons.map((b) => b.text)) === JSON.stringify(['الكل', 'التعليم', 'البيئة', 'الصحة', 'دعم مجتمعي']), JSON.stringify(buttons.map((b) => b.text)))
  check('AR: filter flows right to left ("All" first, on the right)', buttons[0].left > buttons[1].left)
  const latin = await latinIn(`document.querySelector('.featured-category-filter')`)
  check('AR: no Latin text in the filter', latin.length === 0, latin.join(', '))
  await clickFilter(3)
  check('AR: filtering works', (await homeCards()).every((c) => c.tag === 'tag--health') && (await homeCards()).length === expected.health)

  // ---------- Phones: filter and cards fit, in both languages
  for (const lang of ['en', 'ar']) {
    await setLanguage(lang)
    for (const width of [375, 390, 412]) {
      await viewport(width, 844, true)
      await go('/')
      const fits = await ev(`[...document.querySelectorAll('.featured-category-filter__button, #initiatives .card')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})`)
      check(`${lang.toUpperCase()} ${width}px: filter and cards fit, no horizontal overflow`, fits && (await page.noOverflow()))
    }
  }

  await viewport(1440, 900)
  await ev('localStorage.clear()')
  check('No console errors/warnings', page.errors.length === 0, page.errors.join(' / '))
}
