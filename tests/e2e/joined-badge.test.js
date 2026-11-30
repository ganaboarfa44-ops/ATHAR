/**
 * P1 — "Joined" badge on initiative cards (Home, Explore, related initiatives;
 * not on My Initiatives), in the real app (production build).
 *
 * The badge shows only for initiatives the logged-in volunteer has joined and
 * follows joining, cancelling, logging in/out, switching accounts, refreshes
 * and changes made in another tab. Today is fixed to 2026-11-30 by the runner.
 */
export const name = 'P1: Joined badge'

const REGS = 'athar_initiative_registrations'

export default async function joinedBadgeSuite({ page, check }) {
  const { ev, go, typeInto, click, text, viewport, latinIn } = page
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  const regs = async () => JSON.parse((await ev(`localStorage.getItem('${REGS}')`)) ?? '[]')
  const setRegs = (list) => ev(`localStorage.setItem('${REGS}', ${JSON.stringify(JSON.stringify(list))})`)
  const users = async () => JSON.parse((await ev(`localStorage.getItem('athar_users')`)) ?? '[]')

  /** Initiative ids of the cards on this page that show the badge (optionally within `scope`). */
  const badged = (scope = 'main') =>
    ev(`[...document.querySelectorAll('${scope} .card')].filter(c=>c.querySelector('.card__badge--joined')).map(c=>c.querySelector('.card__action').getAttribute('href').split('/').pop()).sort().join(',')`)
  const badgeCount = (scope = 'main') => ev(`document.querySelectorAll('${scope} .card__badge--joined').length`)
  const cardStatus = (id) =>
    ev(`document.querySelector('.card a[href="/initiatives/${id}"]').closest('.card').querySelector('.availability').textContent.trim()`)
  const badgeOf = (id) => `document.querySelector('.card a[href="/initiatives/${id}"]').closest('.card').querySelector('.card__badge--joined')`

  const navClick = async (href) => {
    await ev(`document.querySelector('.nav__panel .nav__link[href="${href}"]').click()`)
    await wait(500)
  }
  const logoutViaNavbar = async () => {
    await ev(`[...document.querySelectorAll('.nav__actions button')].find(b=>/Log out|تسجيل الخروج/.test(b.textContent)).click()`)
    await wait(500)
  }
  const register = async (fullName, email, redirect) => {
    await go(`/register?redirect=${encodeURIComponent(redirect)}`)
    await typeInto('#register-name', fullName)
    await typeInto('#register-email', email)
    await typeInto('#register-password', 'volunteer123')
    await typeInto('#register-confirm', 'volunteer123')
    await click('form.auth__form button[type=submit]')
    await wait(600)
  }
  const login = async (email) => {
    await go('/login')
    await typeInto('#login-email', email)
    await typeInto('#login-password', 'volunteer123')
    await click('form.auth__form button[type=submit]')
    await wait(600)
  }
  const clickJoin = async () => {
    await ev(`document.querySelector('#join-initiative .join__actions button.btn--accent').click()`)
    await wait(400)
  }
  const cancelOnDetails = async () => {
    await ev(`[...document.querySelectorAll('#join-initiative button')].find(b=>b.textContent.includes('Cancel registration')).click()`)
    await wait(300)
    await ev(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent.includes('Yes, cancel it')).click()`)
    await wait(400)
  }

  await viewport(1440, 900)
  await go('/')
  await ev('localStorage.clear()')

  // ---------- Logged out: no badges anywhere
  await go('/')
  check('Logged out: no badge on Home', (await badgeCount()) === 0 && (await ev(`document.querySelectorAll('#initiatives .card').length`)) === 4)
  await go('/initiatives')
  check('Logged out: no badge on Explore', (await badgeCount()) === 0)
  await go('/initiatives/tree-planting')
  check('Logged out: no badge on related initiatives', (await badgeCount('.details__related')) === 0)

  // ---------- Logged in, nothing joined
  await register('Amal Fathy', 'amal@example.com', '/initiatives/nile-cleanup')
  const amal = (await users()).find((user) => user.email === 'amal@example.com')
  check('Logged in, nothing joined: no badge', Boolean(amal) && (await badgeCount()) === 0)

  // ---------- Joining updates every card immediately (no reload)
  await ev('window.__spa = 1')
  await clickJoin()
  check('Joined on the details page', (await text('#join-initiative .join__status')) === 'Joined')
  await navClick('/initiatives')
  check('Explore: badge only on the joined initiative', (await badged()) === 'nile-cleanup', await badged())
  await navClick('/')
  check('Home: badge on the joined featured initiative', (await badged('#initiatives')) === 'nile-cleanup', await badged('#initiatives'))
  check('Updated without a page reload', (await ev('window.__spa')) === 1)

  // ---------- Badge content, placement and accessibility
  check('Badge text', (await ev(`${badgeOf('nile-cleanup')}.textContent.trim()`)) === 'Joined')
  check('Badge sits beside the category tag', await ev(`(()=>{const b=${badgeOf('nile-cleanup')};const row=b.parentElement;return row.classList.contains('card__tags') && row.querySelector('.tag') !== null && row.parentElement.classList.contains('card__body')})()`))
  check('Badge is announced (not inside the aria-hidden image)', await ev(`${badgeOf('nile-cleanup')}.closest('[aria-hidden="true"]') === null`))
  check('Badge is visible', await ev(`(()=>{const b=${badgeOf('nile-cleanup')};const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(b).visibility==='visible'})()`))
  check('Badge decorative icon hidden from screen readers', await ev(`${badgeOf('nile-cleanup')}.querySelector('svg').getAttribute('aria-hidden') === 'true'`))

  // ---------- Related initiatives on another details page
  await go('/initiatives/tree-planting')
  check('Related initiatives: joined one shows the badge', (await badged('.details__related')) === 'nile-cleanup', await badged('.details__related'))

  // ---------- Refresh keeps it
  await go('/initiatives')
  await ev('location.reload()')
  await wait(200)
  await page.ready()
  check('After refresh: badge still correct', (await badged()) === 'nile-cleanup', await badged())

  // ---------- Layout: same tag-row and card heights with and without a badge
  check(
    'Tag row height unchanged by the badge',
    await ev(`(()=>{const h=[...document.querySelectorAll('.explore__grid .card__tags')].map(e=>e.getBoundingClientRect().height);return Math.max(...h)-Math.min(...h) < 0.5})()`),
  )
  check(
    'Cards in a row keep equal heights (mixed joined / not joined)',
    await ev(`(()=>{const c=[...document.querySelectorAll('.explore__grid .card')].map(e=>e.getBoundingClientRect());const rows={};c.forEach(r=>{(rows[Math.round(r.top)] ??= []).push(Math.round(r.height))});return Object.values(rows).every(h=>new Set(h).size===1)})()`),
  )

  // ---------- Cancelling removes it immediately
  await go('/initiatives/nile-cleanup')
  await ev('window.__spa = 2')
  await cancelOnDetails()
  await navClick('/initiatives')
  check('After cancelling: badge gone from Explore', (await badgeCount()) === 0, await badged())
  await navClick('/')
  check('After cancelling: badge gone from Home', (await badgeCount('#initiatives')) === 0)
  check('Cancel update without a page reload', (await ev('window.__spa')) === 2)

  // ---------- My Initiatives: no badge (the footer already says "Joined on ...")
  await go('/initiatives/nile-cleanup')
  await clickJoin()
  await go('/my-initiatives')
  check('My Initiatives: no badge on its cards', (await ev(`document.querySelectorAll('.my-initiatives__grid .card').length`)) === 1 && (await badgeCount('.my-initiatives__grid')) === 0)
  check('My Initiatives: still shows "Joined on ..."', /Joined on/.test(await text('.my-initiatives__grid .card__joined')))

  // ---------- Logging out removes badges immediately
  await go('/initiatives')
  await ev('window.__spa = 3')
  await logoutViaNavbar()
  check('Logout: badges disappear at once', (await badgeCount()) === 0 && (await ev('window.__spa')) === 3)

  // ---------- Another account never sees the first account's badge
  await register('Omar Saeed', 'omar@example.com', '/initiatives')
  check('Second account: no badge for the first account\'s initiative', (await badgeCount()) === 0)
  await go('/initiatives/winter-blankets')
  await clickJoin()
  await navClick('/initiatives')
  check('Second account: only their own initiative is badged', (await badged()) === 'winter-blankets', await badged())

  // ---------- Switching accounts (log out, log in as the first account)
  await logoutViaNavbar()
  await login('amal@example.com')
  await go('/initiatives')
  check('Switching back: first account sees only their badge', (await badged()) === 'nile-cleanup', await badged())

  // ---------- A change made in another tab arrives through the storage event
  await ev('window.__spa = 4')
  await setRegs([...(await regs()), { userId: amal.id, initiativeId: 'reading-corners', joinedAt: '2026-11-30T09:00:00.000Z' }])
  await ev(`window.dispatchEvent(new StorageEvent('storage', { key: '${REGS}' }))`)
  await wait(300)
  check('Other tab: new registration badged without reload', (await badged()) === 'nile-cleanup,reading-corners' && (await ev('window.__spa')) === 4, await badged())

  // ---------- Together with Full and Ended (capacity/date behaviour unchanged)
  await setRegs([
    ...(await regs()),
    ...Array.from({ length: 9 }, (_, i) => ({ userId: `other-${i}`, initiativeId: 'digital-skills', joinedAt: '2026-11-01T10:00:00.000Z' })),
  ])
  await go('/initiatives/digital-skills')
  await clickJoin()
  await setRegs([...(await regs()), { userId: amal.id, initiativeId: 'home-repairs', joinedAt: '2026-11-10T10:00:00.000Z' }])
  await go('/initiatives')
  check('Joined + Full: badge and "Full" together', (await ev(`Boolean(${badgeOf('digital-skills')})`)) && (await cardStatus('digital-skills')) === 'Full', await cardStatus('digital-skills'))
  check('Joined + Ended: badge and "Ended" together', (await ev(`Boolean(${badgeOf('home-repairs')})`)) && (await cardStatus('home-repairs')) === 'Ended', await cardStatus('home-repairs'))
  check('Initiatives not joined stay unbadged', !(await ev(`Boolean(${badgeOf('vision-screening')})`)) && (await badged()) === 'digital-skills,home-repairs,nile-cleanup,reading-corners', await badged())

  // ---------- Arabic + RTL
  await ev(`document.querySelector('.nav__actions .lang-switch__btn[lang=ar]').click()`)
  await wait(400)
  check('AR: dir=rtl', (await ev('document.documentElement.dir')) === 'rtl')
  check('AR: badge text', (await ev(`${badgeOf('nile-cleanup')}.textContent.trim()`)) === 'منضم')
  check(
    'AR: badge follows the tag towards the left (RTL order)',
    await ev(`(()=>{const b=${badgeOf('nile-cleanup')};const t=b.parentElement.querySelector('.tag');return b.getBoundingClientRect().right <= t.getBoundingClientRect().left + 0.5})()`),
  )
  const latin = await latinIn(`document.querySelector('.explore__grid')`)
  check('AR: no Latin text in the cards', latin.length === 0, latin.join(', '))
  await go('/')
  check('AR: Home badge', (await badged('#initiatives')) === 'nile-cleanup,reading-corners', await badged('#initiatives'))

  // ---------- Small screens (AR and EN)
  await viewport(375, 800, true)
  for (const path of ['/', '/initiatives', '/initiatives/tree-planting']) {
    await go(path)
    check(`No horizontal overflow 375px AR ${path}`, await page.noOverflow())
  }
  await ev(`localStorage.setItem('athar.language', 'en')`)
  await go('/initiatives')
  check('No horizontal overflow 375px EN /initiatives', await page.noOverflow())
  check('Mobile: badge still beside the tag', await ev(`(()=>{const b=${badgeOf('nile-cleanup')};const t=b.parentElement.querySelector('.tag');return Math.abs(b.getBoundingClientRect().top - t.getBoundingClientRect().top) < 2})()`))
  await viewport(1440, 900)

  check('No console errors/warnings', page.errors.length === 0, page.errors.join(' / '))
}
