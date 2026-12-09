/**
 * P1 — initiative capacity (spots left / full) and date restrictions (ended),
 * in the real app (production build), English and Arabic.
 *
 * Joins are stored and checked by the server (api/registrations.js); the
 * runner's in-memory test backend stands in for PostgreSQL, and other
 * volunteers are added to it with `backend`. The browser's "today" is fixed by
 * the test runner (2026-11-30) and moved with page.setToday(), which moves the
 * server's clock too, so the date checks do not depend on the real date. Sample dates roll with "today": on 2026-11-30 vision-screening is
 * today, home-repairs ended 10 days ago and nile-cleanup is on 2026-12-12. The pure rules are also covered
 * by tests/unit/availability.test.js.
 */
export const name = 'P1: Capacity & date restrictions'

export default async function capacitySuite({ page, check, backend }) {
  const { ev, go, typeInto, click, text, viewport, latinIn, setToday } = page
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  /** Joins stored on the server (optionally only one volunteer's). */
  const countFor = (initiativeId, userId) => backend.countFor(initiativeId, userId)
  const loginAs = (userId) => backend.loginAs(userId)
  const logout = () => backend.logout()

  const cardStatus = (id) =>
    ev(`document.querySelector('.card a[href="/initiatives/${id}"]')?.closest('.card').querySelector('.card__availability .availability')?.textContent.trim() ?? null`)
  const cardDate = (id) =>
    ev(`document.querySelector('.card a[href="/initiatives/${id}"]')?.closest('.card').querySelector('time')?.getAttribute('datetime') ?? null`)
  const dialogText = () => text('dialog .dialog__text')
  const openCancelDialog = async (scope) => {
    await ev(`[...document.querySelectorAll('${scope} button')].find(b=>b.textContent.includes('Cancel registration')||b.textContent.includes('إلغاء التسجيل')).click()`)
    await wait(300)
  }
  const clickDialog = async (label) => {
    await ev(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent.includes(${JSON.stringify(label)})).click()`)
    await wait(400)
  }
  const cardStatusClass = (id) =>
    ev(`document.querySelector('.card a[href="/initiatives/${id}"]')?.closest('.card').querySelector('.card__availability').className ?? null`)
  const factStatus = () => text('.details__availability dd')
  const panelTitle = () => text('#join-title')
  const joinButton = () =>
    ev(`(()=>{const b=document.querySelector('#join-initiative .join__actions button');return b?{text:b.textContent.trim(),disabled:b.disabled,describedBy:b.getAttribute('aria-describedby')}:null})()`)
  const notice = () => text('.notice p')
  const clickJoin = async () => {
    await ev(`document.querySelector('#join-initiative .join__actions button.btn--accent').click()`)
    await wait(400)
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

  await viewport(1440, 900)
  await go('/')
  await ev('localStorage.clear()')

  // ---------- Spots left on cards (nobody joined yet; today = 2026-11-30)
  await go('/initiatives')
  check('EN: every card shows its availability', (await ev(`document.querySelectorAll('.explore__grid .card').length`)) === (await ev(`document.querySelectorAll('.explore__grid .card .card__availability').length`)))
  check('EN: open card shows spots left (40)', (await cardStatus('nile-cleanup')) === '40 spots left', await cardStatus('nile-cleanup'))
  check('Availability has a screen-reader label', (await ev(`document.querySelector('.card__availability .visually-hidden').textContent`)) === 'Availability: ')

  // ---------- Joining the last spot (digital-skills: 10 spots, 9 taken by others)
  await backend.addOthers('digital-skills', 9)
  await go('/initiatives')
  check('Spots left = capacity - joined (1 left)', (await cardStatus('digital-skills')) === '1 spot left', await cardStatus('digital-skills'))
  await go('/initiatives/digital-skills')
  check('Details: spots left shown', (await factStatus()) === '1 spot left', await factStatus())
  check('Details: guest can still log in to join', (await ev(`Boolean(document.querySelector('#join-initiative a[href^="/login"]'))`)))

  await register('Amal Fathy', 'amal@example.com', '/initiatives/digital-skills')
  const amal = backend.findUser('amal@example.com')
  check('Registered first volunteer', Boolean(amal) && (await ev('location.pathname')) === '/initiatives/digital-skills')
  await clickJoin()
  check('Joining the last available spot succeeds', countFor('digital-skills') === 10 && (await notice())?.startsWith('You have joined'))
  check('Initiative is now full (details)', (await factStatus()) === 'Full', await factStatus())
  check('Member still sees their joined state', (await text('.join__status')) === 'Joined')
  await go('/initiatives')
  check('Card shows Full', (await cardStatus('digital-skills')) === 'Full' && (await cardStatusClass('digital-skills')).includes('card__availability--full'))

  // ---------- Blocking a join when full
  await logout()
  await go('/initiatives/digital-skills')
  check('Guest: full panel instead of login links', (await panelTitle()) === 'This initiative is full' && !(await ev(`Boolean(document.querySelector('#join-initiative a[href^="/login"]'))`)))
  await register('Omar Saeed', 'omar@example.com', '/initiatives/digital-skills')
  const omar = backend.findUser('omar@example.com')
  check('Full: status title', (await panelTitle()) === 'This initiative is full', await panelTitle())
  check('Full: explanation shown', (await text('#join-closed-text')) === 'All volunteer spots have been taken. Explore other initiatives that still need help.')
  const fullButton = await joinButton()
  check('Full: join button disabled and explained', fullButton?.text === 'Initiative full' && fullButton.disabled && fullButton.describedBy === 'join-closed-text', JSON.stringify(fullButton))
  check('Full: status pill', (await text('#join-initiative .join__status')) === 'Full')

  // ---------- Enforced in the join logic: a stale page cannot overbook
  backend.removeRegistration(backend.findUser('other-digital-skills-0@example.test').id, 'digital-skills')
  await go('/initiatives/digital-skills')
  check('A spot opened up: Join available again', (await factStatus()) === '1 spot left' && (await joinButton())?.disabled === false)
  // Someone else takes the last spot (e.g. in another tab) while this page still shows "1 spot left".
  await backend.addOthers('digital-skills', 1, 100)
  await clickJoin()
  check('Stale page: join refused with a "full" notice', (await notice()) === 'Sorry, “Digital Skills for Seniors” is full. All volunteer spots have been taken.', await notice())
  check('Stale page: no overbooking', countFor('digital-skills') === 10 && countFor('digital-skills', omar.id) === 0)
  check('Stale page: panel switches to Full', (await panelTitle()) === 'This initiative is full' && (await factStatus()) === 'Full')

  // ---------- Cancelling restores a spot
  await loginAs(amal.id)
  await go('/initiatives/digital-skills')
  await openCancelDialog('#join-initiative')
  check(
    'Cancel message (open initiative) is conditional',
    (await dialogText()) === 'You will be removed from “Digital Skills for Seniors”. You can join again later if spots are still available and the initiative hasn’t ended.',
    await dialogText(),
  )
  await clickDialog('Yes, cancel it')
  check('Cancelling frees a spot', countFor('digital-skills') === 9 && (await factStatus()) === '1 spot left', await factStatus())
  await loginAs(omar.id)
  await go('/initiatives/digital-skills')
  await clickJoin()
  check('Freed spot can be taken by another volunteer', countFor('digital-skills', omar.id) === 1 && (await factStatus()) === 'Full')

  // ---------- Rapid repeated clicks (math-tutoring: 12 spots, 11 taken)
  await backend.addOthers('math-tutoring', 11)
  await go('/initiatives/math-tutoring')
  await ev(`(()=>{const b=document.querySelector('#join-initiative .join__actions button.btn--accent');b.click();b.click();b.click()})()`)
  await wait(400)
  check('Repeated clicks: one registration, never over capacity', countFor('math-tutoring') === 12 && countFor('math-tutoring', omar.id) === 1)

  // ---------- Rolling dates (today = 2026-11-30)
  await go('/initiatives')
  check(
    'Rolling dates: today, 10 days ago, in 12 days',
    (await cardDate('vision-screening')) === '2026-11-30' && (await cardDate('home-repairs')) === '2026-11-20' && (await cardDate('nile-cleanup')) === '2026-12-12',
    [await cardDate('vision-screening'), await cardDate('home-repairs'), await cardDate('nile-cleanup')].join(' '),
  )
  check(
    'Explore order: upcoming first (today, then soonest), ended last',
    (await ev(`(()=>{const h=[...document.querySelectorAll('.explore__grid .card__action')].map(a=>a.getAttribute('href').split('/').pop());return [h[0],h[1],h[h.length-1]].join(' ')})()`)) === 'vision-screening nile-cleanup home-repairs',
    await ev(`[...document.querySelectorAll('.explore__grid .card__action')].map(a=>a.getAttribute('href').split('/').pop()).join(', ')`),
  )

  // ---------- Dates: an initiative dated today can be joined
  await go('/initiatives/vision-screening')
  check('Dated today: still open', (await factStatus()) === '14 spots left' && (await joinButton())?.disabled === false, await factStatus())
  await clickJoin()
  check('Dated today: joining allowed', countFor('vision-screening', omar.id) === 1)

  // ---------- Dates: past initiatives are ended and cannot be joined
  await go('/initiatives')
  check('Past initiative card shows Ended', (await cardStatus('home-repairs')) === 'Ended' && (await cardStatusClass('home-repairs')).includes('card__availability--ended'))
  check('Upcoming initiative still open', (await cardStatus('reading-corners')) === '15 spots left', await cardStatus('reading-corners'))
  await go('/initiatives/home-repairs')
  check('Ended: status title', (await panelTitle()) === 'This initiative has ended', await panelTitle())
  check('Ended: explanation shown', (await text('#join-closed-text')) === 'Its date has passed, so it is no longer accepting volunteers.')
  const endedButton = await joinButton()
  check('Ended: join button disabled', endedButton?.text === 'Joining closed' && endedButton.disabled, JSON.stringify(endedButton))
  check('Ended: details show Ended', (await factStatus()) === 'Ended')

  // Enforced in the join logic: the page was loaded on the initiative's day, the date passes before Join is pressed.
  await loginAs(amal.id)
  await go('/initiatives/vision-screening')
  check('Last day: Join available', (await joinButton())?.disabled === false)
  await setToday('2026-12-01') // midnight passes; the page is not reloaded
  await clickJoin()
  check('Date passed before clicking: join refused with notice', (await notice()) === 'Sorry, “Vision Screening for Schoolchildren” has ended and is no longer accepting volunteers.', await notice())
  check('Date passed: nothing written', countFor('vision-screening', amal.id) === 0)
  check('Date passed: panel switches to Ended', (await panelTitle()) === 'This initiative has ended')
  await setToday('2026-11-30')

  // ---------- Cancelling after an initiative has ended
  // Omar joined home-repairs before it ended (saved earlier, so the date rule did not apply then).
  const joinHomeRepairsEarlier = () => backend.addRegistration(omar.id, 'home-repairs', new Date('2026-11-10T10:00:00.000Z'))
  await loginAs(omar.id)
  joinHomeRepairsEarlier()
  await go('/initiatives/home-repairs')
  check('Ended but already joined: member keeps their joined state', (await text('.join__status')) === 'Joined' && (await factStatus()) === 'Ended')
  await openCancelDialog('#join-initiative')
  check(
    'Cancel message (ended) says re-joining is not possible',
    (await dialogText()) === 'You will be removed from “Village Home Repair Week”. This initiative has ended, so you won’t be able to join it again.',
    await dialogText(),
  )
  await clickDialog('Yes, cancel it')
  check('Cancelling after it ended still works', countFor('home-repairs', omar.id) === 0)
  check('...and re-joining is then not offered', (await panelTitle()) === 'This initiative has ended' && (await joinButton())?.disabled === true)

  joinHomeRepairsEarlier()
  await go('/my-initiatives')
  check(
    'My Initiatives sorted by date (ended first)',
    (await ev(`[...document.querySelectorAll('.my-initiatives__grid .card__title')].map(e=>e.textContent).slice(0,2).join('|')`)) === 'Village Home Repair Week|Vision Screening for Schoolchildren',
  )
  await ev(`document.querySelector('.my-initiatives__grid a[href="/initiatives/home-repairs"]').closest('li').querySelector('button').click()`)
  await wait(300)
  check('My Initiatives: ended cancel message', (await dialogText())?.includes('This initiative has ended, so you won’t be able to join it again.'), await dialogText())
  await clickDialog('Keep my registration')
  backend.removeRegistration(omar.id, 'home-repairs')

  // ---------- Rolling dates never go stale (month/year ends, leap years)
  for (const [today, nile, vision, home] of [
    ['2027-06-15', '2027-06-27', '2027-06-15', '2027-06-05'],
    ['2026-12-25', '2027-01-06', '2026-12-25', '2026-12-15'],
    ['2028-02-20', '2028-03-03', '2028-02-20', '2028-02-10'],
    ['2028-03-05', '2028-03-17', '2028-03-05', '2028-02-24'],
  ]) {
    await setToday(today)
    await go('/initiatives')
    const dates = [await cardDate('nile-cleanup'), await cardDate('vision-screening'), await cardDate('home-repairs')].join(' ')
    check(`Rolling dates on ${today}`, dates === [nile, vision, home].join(' '), dates)
    check(
      `On ${today}: past ended, today and upcoming open`,
      (await cardStatus('home-repairs')) === 'Ended' && (await cardStatus('nile-cleanup')) === '40 spots left' && (await cardStatus('vision-screening')) === '13 spots left',
      [await cardStatus('home-repairs'), await cardStatus('nile-cleanup'), await cardStatus('vision-screening')].join(' | '),
    )
  }
  await setToday('2026-11-30')

  // ---------- Arabic + RTL
  await backend.addOthers('health-awareness', 19)
  await backend.addOthers('tree-planting', 33)
  await backend.addOthers('ramadan-boxes', 25)
  await ev(`document.querySelector('.nav__actions .lang-switch__btn[lang=ar]').click()`)
  await wait(300)
  await go('/initiatives')
  check('AR: dir=rtl', (await ev('document.documentElement.dir')) === 'rtl')
  check('AR: Full', (await cardStatus('digital-skills')) === 'مكتملة', await cardStatus('digital-skills'))
  check('AR: Ended', (await cardStatus('home-repairs')) === 'انتهت', await cardStatus('home-repairs'))
  check('AR: one spot left', (await cardStatus('health-awareness')) === 'مكان واحد متبقٍ', await cardStatus('health-awareness'))
  check('AR: two spots left', (await cardStatus('tree-planting')) === 'مكانان متبقيان', await cardStatus('tree-planting'))
  check('AR: 5 spots left (few)', (await cardStatus('ramadan-boxes')) === '٥ أماكن متبقية', await cardStatus('ramadan-boxes'))
  check('AR: 15 spots left (many)', (await cardStatus('reading-corners')) === '١٥ مكانًا متبقيًا', await cardStatus('reading-corners'))
  check('AR: screen-reader label', (await ev(`document.querySelector('.card__availability .visually-hidden').textContent`)) === 'الأماكن المتاحة: ')

  await go('/initiatives/home-repairs')
  check('AR: ended title', (await panelTitle()) === 'انتهت هذه المبادرة', await panelTitle())
  check('AR: ended button', (await joinButton())?.text === 'انتهى التسجيل')
  check('AR: ended fact', (await factStatus()) === 'انتهت')
  check('AR: spots-left label', (await ev(`document.querySelector('.details__availability dt').textContent.trim()`)) === 'الأماكن المتبقية')
  const latinEnded = await latinIn(`document.querySelector('#join-initiative')`)
  check('AR: no Latin text in the ended panel', latinEnded.length === 0, latinEnded.join(', '))

  joinHomeRepairsEarlier()
  await go('/initiatives/home-repairs')
  await openCancelDialog('#join-initiative')
  check(
    'AR: ended cancel message',
    (await dialogText()) === 'ستتم إزالتك من «أسبوع ترميم منازل القرية». انتهت هذه المبادرة، لذا لن تتمكن من الانضمام إليها مرة أخرى.',
    await dialogText(),
  )
  await clickDialog('الإبقاء على تسجيلي')

  await loginAs(amal.id)
  await go('/initiatives/vision-screening')
  await setToday('2026-12-01')
  await clickJoin()
  check('AR: ended notice', (await notice()) === 'عذرًا، انتهت مبادرة «فحص النظر لأطفال المدارس» ولم تعد تستقبل متطوعين.', await notice())
  await setToday('2026-11-30')

  await logout()
  await go('/initiatives/digital-skills')
  check('AR: full title', (await panelTitle()) === 'اكتمل العدد في هذه المبادرة', await panelTitle())
  check('AR: full button', (await joinButton())?.text === 'المبادرة مكتملة')
  check('AR: full pill', (await text('#join-initiative .join__status')) === 'مكتملة')
  const latinFull = await latinIn(`document.querySelector('#join-initiative')`)
  check('AR: no Latin text in the full panel', latinFull.length === 0, latinFull.join(', '))
  check('AR: status pill sits on the right (RTL)', await ev(`(()=>{const p=document.querySelector('#join-initiative .join__status').getBoundingClientRect();const s=document.querySelector('#join-initiative').getBoundingClientRect();return s.right-p.right < p.left-s.left})()`))

  // ---------- Small screens
  await viewport(375, 800, true)
  for (const path of ['/initiatives', '/initiatives/digital-skills', '/initiatives/home-repairs']) {
    await go(path)
    check(`No horizontal overflow 375px AR ${path}`, await page.noOverflow())
  }
  await viewport(1440, 900)

  check('No console errors/warnings', page.errors.length === 0, page.errors.join(' / '))
}
