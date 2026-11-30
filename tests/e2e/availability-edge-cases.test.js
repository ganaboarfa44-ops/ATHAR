/**
 * P1 edge cases with broken initiative data: missing, impossible and
 * malformed dates ("Not open yet", joining blocked, sorted last) and missing
 * or non-numeric capacity/duration ("Not specified", no crash), in English
 * and Arabic.
 *
 * Runs on the Vite dev server against tests/e2e/fixtures/initiatives/, which
 * renders the real pages with four deliberately broken test initiatives.
 * Today is fixed to 2026-11-30 by the test runner.
 */
export const name = 'P1: Unknown dates & missing values'
export const server = 'dev'

const FIXTURE = '/tests/e2e/fixtures/initiatives/index.html'
const UNKNOWN = ['test-no-date', 'test-impossible-date', 'test-malformed-date']

export default async function availabilityEdgeCasesSuite({ page, check }) {
  const { ev, go, text, viewport, latinIn } = page
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  const open = (query = '') => go(`${FIXTURE}${query}`)
  const crashed = () => ev(`Boolean(document.querySelector('#crashed'))`)
  const card = (id, selector) =>
    ev(`document.querySelector('.card a[href="/initiatives/${id}"]')?.closest('.card').querySelector('${selector}')?.textContent.trim() ?? null`)
  const cardHasTime = (id) => ev(`Boolean(document.querySelector('.card a[href="/initiatives/${id}"]')?.closest('.card').querySelector('time'))`)
  const cardOrder = () => ev(`[...document.querySelectorAll('.explore__grid .card__action')].map(a=>a.getAttribute('href').replace('/initiatives/',''))`)
  const factByLabel = (label) =>
    ev(`(()=>{const row=[...document.querySelectorAll('.details__facts > div')].find(d=>d.querySelector('dt').textContent.trim()===${JSON.stringify(label)});return row?row.querySelector('dd').textContent.trim():null})()`)
  const panelTitle = () => text('#join-title')
  const joinButton = () =>
    ev(`(()=>{const b=document.querySelector('#join-initiative .join__actions button');return b?{text:b.textContent.trim(),disabled:b.disabled,describedBy:b.getAttribute('aria-describedby')}:null})()`)
  const dialogText = () => text('dialog .dialog__text')
  const regs = async () => JSON.parse((await ev(`localStorage.getItem('athar_initiative_registrations')`)) ?? '[]')

  // A logged-in volunteer who joined one initiative with no date, one past and one upcoming.
  await viewport(1440, 900)
  await open()
  await ev(`(()=>{localStorage.clear();
    localStorage.setItem('athar_users', JSON.stringify([{id:'u1',name:'Test Volunteer',email:'test@example.com',passwordHash:'x'}]));
    localStorage.setItem('athar_current_user', JSON.stringify({userId:'u1'}));
    localStorage.setItem('athar_initiative_registrations', JSON.stringify([
      {userId:'u1',initiativeId:'test-no-date',joinedAt:'2026-11-01T10:00:00.000Z'},
      {userId:'u1',initiativeId:'nile-cleanup',joinedAt:'2026-11-01T10:00:00.000Z'},
      {userId:'u1',initiativeId:'home-repairs',joinedAt:'2026-11-01T10:00:00.000Z'}]))})()`)

  // ---------- Explore: cards and sort order
  await open()
  check('Explore renders with broken data (no crash)', !(await crashed()) && (await ev(`document.querySelectorAll('.explore__grid .card').length`)) === 16)
  const order = await cardOrder()
  check('Unknown dates are sorted after all valid dates', JSON.stringify(order.slice(-3)) === JSON.stringify(UNKNOWN), order.join(', '))
  check(
    'Upcoming first in date order, then ended, then unknown dates',
    order[0] === 'vision-screening' && order[1] === 'test-missing-numbers' && order[2] === 'nile-cleanup' && order[order.length - 4] === 'home-repairs',
    order.join(', '),
  )
  for (const id of UNKNOWN) {
    check(
      `Card ${id}: "Date to be announced" and "Not open yet"`,
      (await card(id, '.card__meta li:nth-child(2)'))?.endsWith('Date to be announced') && (await card(id, '.availability')) === 'Not open yet' && !(await cardHasTime(id)),
      `${await card(id, '.card__meta li:nth-child(2)')} | ${await card(id, '.availability')}`,
    )
  }
  check('Unknown date status styled as a status pill', (await ev(`document.querySelector('.card a[href="/initiatives/test-no-date"]').closest('.card').querySelector('.availability').className`)) === 'availability availability--unscheduled')
  check('No capacity: "Open to volunteers"', (await card('test-missing-numbers', '.availability')) === 'Open to volunteers')

  // ---------- Details: unknown date blocks joining
  await open('?view=details&id=test-impossible-date')
  check('Details with impossible date renders (no crash)', !(await crashed()) && (await text('h1')) === 'Impossible Date Initiative')
  check('Date fact: "Date to be announced"', (await factByLabel('Date')) === 'Date to be announced', await factByLabel('Date'))
  check('Spots fact: "Not open yet"', (await factByLabel('Spots left')) === 'Not open yet', await factByLabel('Spots left'))
  check('Panel: title', (await panelTitle()) === 'Date not announced yet', await panelTitle())
  check('Panel: explanation', (await text('#join-closed-text')) === 'Joining will open once the date of this initiative is confirmed.')
  const button = await joinButton()
  check('Panel: join button disabled and explained', button?.text === 'Joining not open yet' && button.disabled && button.describedBy === 'join-closed-text', JSON.stringify(button))
  check('Panel: status pill', (await text('#join-initiative .join__status')) === 'Not open yet')
  // (Related cards elsewhere on the page may legitimately say "Ended"; only this initiative's facts and panel matter.)
  check('Unknown date is never shown as Ended', !(await ev(`/\\bEnded\\b|has ended/.test(document.querySelector('.details__aside').innerText)`)))
  check('Nothing was joined', !(await regs()).some((entry) => entry.initiativeId === 'test-impossible-date'))

  await open('?view=details&id=test-malformed-date')
  check('Details with malformed date: blocked too', !(await crashed()) && (await panelTitle()) === 'Date not announced yet' && (await joinButton())?.disabled === true)

  // ---------- Details: missing / non-numeric capacity and duration
  await open('?view=details&id=test-missing-numbers')
  check('Details with missing numbers renders (no crash)', !(await crashed()) && (await text('h1')) === 'Missing Numbers Initiative')
  check('Duration: "Not specified"', (await factByLabel('Duration')) === 'Not specified', await factByLabel('Duration'))
  check('Volunteers needed: "Not specified"', (await factByLabel('Volunteers needed')) === 'Not specified', await factByLabel('Volunteers needed'))
  check('Spots: "Open to volunteers"', (await factByLabel('Spots left')) === 'Open to volunteers')
  check('Valid date still shown', (await ev(`document.querySelector('.details__facts time')?.getAttribute('datetime')`)) === '2026-12-05')
  await ev(`document.querySelector('#join-initiative .join__actions button.btn--accent').click()`)
  await wait(400)
  check('No capacity limit: joining works', (await regs()).some((entry) => entry.userId === 'u1' && entry.initiativeId === 'test-missing-numbers'))

  // ---------- Joined before the date became unknown: cancel message is accurate
  await open('?view=details&id=test-no-date')
  check('Member of an unknown-date initiative keeps the joined state', (await text('#join-initiative .join__status')) === 'Joined')
  await ev(`[...document.querySelectorAll('#join-initiative button')].find(b=>b.textContent.includes('Cancel registration')).click()`)
  await wait(300)
  check(
    'Cancel message (unknown date) explains re-joining waits for the date',
    (await dialogText()) === 'You will be removed from “No Date Initiative”. Its date hasn’t been announced, so you won’t be able to join again until it is confirmed.',
    await dialogText(),
  )
  await ev(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent.includes('Keep my registration')).click()`)
  await wait(300)

  // ---------- My Initiatives: sort order and cancel message
  await open('?view=mine')
  const mine = await ev(`[...document.querySelectorAll('.my-initiatives__grid .card__title')].map(e=>e.textContent)`)
  check(
    'My Initiatives: past first, unknown date last',
    JSON.stringify(mine) === JSON.stringify(['Village Home Repair Week', 'Missing Numbers Initiative', 'Nile Corniche Clean-Up Day', 'No Date Initiative']),
    mine.join(' | '),
  )
  await ev(`document.querySelector('.my-initiatives__grid a[href="/initiatives/test-no-date"]').closest('li').querySelector('button').click()`)
  await wait(300)
  check('My Initiatives: unknown-date cancel message', (await dialogText())?.includes('Its date hasn’t been announced'), await dialogText())
  await ev(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent.includes('Keep my registration')).click()`)
  await wait(300)

  // ---------- Arabic + RTL
  await ev(`localStorage.setItem('athar.language', 'ar')`)
  await open()
  check('AR: dir=rtl', (await ev('document.documentElement.dir')) === 'rtl')
  check('AR: unknown date on card', (await card('test-no-date', '.card__meta li:nth-child(2)'))?.endsWith('سيُعلن الموعد لاحقًا'))
  check('AR: "Not open yet" on card', (await card('test-no-date', '.availability')) === 'لم يُفتح التسجيل بعد', await card('test-no-date', '.availability'))
  check('AR: no capacity', (await card('test-missing-numbers', '.availability')) === 'متاحة للمتطوعين')

  await open('?view=details&id=test-impossible-date')
  check('AR: panel title', (await panelTitle()) === 'لم يُعلن الموعد بعد', await panelTitle())
  check('AR: panel explanation', (await text('#join-closed-text')) === 'سيُفتح التسجيل بمجرد تأكيد موعد هذه المبادرة.')
  check('AR: button', (await joinButton())?.text === 'التسجيل غير متاح بعد')
  check('AR: date fact', (await factByLabel('التاريخ')) === 'سيُعلن الموعد لاحقًا')
  const latin = await latinIn(`document.querySelector('.details__aside')`)
  check('AR: no Latin text in facts and panel', latin.length === 0, latin.join(', '))

  await open('?view=details&id=test-missing-numbers')
  check('AR: "Not specified" for duration and volunteers', (await factByLabel('المدة')) === 'غير محدد' && (await factByLabel('عدد المتطوعين المطلوب')) === 'غير محدد', `${await factByLabel('المدة')} | ${await factByLabel('عدد المتطوعين المطلوب')}`)

  await open('?view=details&id=test-no-date')
  await ev(`[...document.querySelectorAll('#join-initiative button')].find(b=>b.textContent.includes('إلغاء التسجيل')).click()`)
  await wait(300)
  check(
    'AR: unknown-date cancel message',
    (await dialogText()) === 'ستتم إزالتك من «مبادرة بلا موعد». لم يُعلن موعد هذه المبادرة بعد، لذا لن تتمكن من الانضمام مرة أخرى حتى يتم تأكيده.',
    await dialogText(),
  )
  await ev(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent.includes('الإبقاء على تسجيلي')).click()`)
  await wait(300)

  await viewport(375, 800, true)
  await open('?view=details&id=test-impossible-date')
  check('Mobile (AR): no horizontal overflow', await page.noOverflow())
  await viewport(1440, 900)

  check('No console errors/warnings', page.errors.length === 0, page.errors.join(' / '))
  await ev(`localStorage.clear()`)
}
