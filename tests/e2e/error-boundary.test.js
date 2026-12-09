/**
 * Error Boundary integrated in the real app (production build).
 *
 * The app has no test hooks, so the suite makes a real page crash while it
 * renders: it wraps Intl.PluralRules so it throws on demand, but only on
 * /initiatives. The Explore page uses it (results count), so Explore fails to
 * render while Home (whose cards also use plurals), the navbar and the footer
 * keep working.
 */
export const name = 'P0: Error Boundary (in the app)'

const CRASH_MESSAGE = 'ATHAR test crash'

// Installs the switchable crash (idempotent) and sets it on/off.
const crashScript = (on) =>
  `(()=>{if(!window.__realPluralRules){const Real=Intl.PluralRules;window.__realPluralRules=Real;` +
  `const Fake=function(...args){if(window.__crash&&location.pathname==='/initiatives')throw new Error('${CRASH_MESSAGE}');return new Real(...args)};` +
  `Fake.prototype=Real.prototype;Fake.supportedLocalesOf=Real.supportedLocalesOf;Intl.PluralRules=Fake}` +
  `window.__crash=${on}})()`

export default async function errorBoundarySuite({ page, check }) {
  const { ev, go, viewport, latinIn, send } = page
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  const crash = (on) => ev(crashScript(on))
  const navClick = async (href) => {
    await ev(`[...document.querySelectorAll('.nav__panel .nav__link')].find(a=>a.getAttribute('href')==='${href}').click()`)
    await wait(500)
  }
  const fallbackShown = () => ev(`Boolean(document.querySelector('main .error-fallback'))`)
  const fallbackText = (selector) => ev(`document.querySelector('main .error-fallback ${selector}')?.textContent.trim() ?? null`)
  const h1 = () => ev(`document.querySelector('main h1')?.textContent.trim() ?? null`)
  const layoutIntact = () => ev(`Boolean(document.querySelector('header .nav__panel') && document.querySelector('footer') && document.querySelector('main'))`)
  const clickRetry = async () => {
    await ev(`document.querySelector('main .error-fallback .btn--primary').click()`)
    await wait(400)
  }

  await viewport(1440, 900)
  await go('/')
  await ev('localStorage.clear()')
  await go('/')

  // ---------- Normal rendering is unaffected
  check('No error: Home renders normally', (await h1())?.includes('Make a Difference') && !(await fallbackShown()))
  await navClick('/initiatives')
  check('No error: Explore renders normally', (await h1()) === 'Explore Volunteer Opportunities' && !(await fallbackShown()))
  await navClick('/')

  // ---------- A page crashes while rendering (SPA navigation)
  await ev('window.__spa = 1')
  await crash(true)
  await navClick('/initiatives')
  check('Crashing page shows the fallback (no blank screen)', await fallbackShown())
  check('EN: title', (await fallbackText('h1')) === 'Something went wrong', await fallbackText('h1'))
  check(
    'EN: message',
    (await fallbackText('.empty-state__text')) ===
      'An unexpected problem stopped this page from loading. You can try again, or go back to the home page.',
  )
  check('EN: retry button', (await fallbackText('.btn--primary')) === 'Try again')
  check('EN: home link', (await fallbackText('a.btn')) === 'Back to Home')
  check('Navbar and footer still render', await layoutIntact())
  check('URL kept (/initiatives)', (await ev('location.pathname')) === '/initiatives')
  check('Tab title shows the error', (await ev('document.title')) === 'Something went wrong | ATHAR', await ev('document.title'))
  // After a navigation the router focuses <main> (app convention); the fallback inside it is role="alert".
  check('Focus is on the main content after navigating', await ev(`(()=>{const a=document.activeElement;return a?.id==='main-content'||Boolean(a?.closest('.error-fallback'))})()`))
  check('Production: no technical details shown', (await ev(`document.querySelectorAll('.error-fallback__details').length`)) === 0 && !(await ev(`document.body.innerText.includes('${CRASH_MESSAGE}')`)))
  check('Error still logged to the console for debugging', page.errors.some((e) => e.includes(CRASH_MESSAGE)), page.errors.join(' / '))

  // ---------- Retry
  await clickRetry()
  check('Retry while still failing shows the fallback again', await fallbackShown())
  check('Failed retry moves focus to the message', await ev(`document.activeElement?.classList.contains('error-fallback')`))
  await crash(false)
  await clickRetry()
  check('Retry after recovery renders the page', (await h1()) === 'Explore Volunteer Opportunities' && !(await fallbackShown()))
  check('Recovered page works (results listed)', (await ev(`document.querySelectorAll('.explore__grid .card').length`)) >= 8)
  check('No full page reload during crash and retry', (await ev('window.__spa')) === 1)

  // ---------- Navigating away clears the error
  await navClick('/')
  await crash(true)
  await navClick('/initiatives')
  check('Crash again on Explore', await fallbackShown())
  await navClick('/')
  check('Navbar link to another page clears the error', (await h1())?.includes('Make a Difference') && !(await fallbackShown()))
  await navClick('/initiatives')
  check('Crashing page shows the fallback again', await fallbackShown())
  await ev(`document.querySelector('main .error-fallback a.btn').click()`)
  await wait(500)
  check('"Back to Home" navigates home and clears the error', (await ev('location.pathname')) === '/' && (await h1())?.includes('Make a Difference'))
  check('"Back to Home" is an in-app navigation', (await ev('window.__spa')) === 1)
  await crash(false)

  // ---------- Crash on first load (direct URL)
  const { result } = await send('Page.addScriptToEvaluateOnNewDocument', { source: crashScript(true) })
  await go('/initiatives')
  check('Direct load of a crashing page shows the fallback', (await fallbackShown()) && (await layoutIntact()))
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: result.identifier })
  await crash(false)
  await clickRetry()
  check('Retry after direct-load crash renders the page', (await h1()) === 'Explore Volunteer Opportunities')

  // ---------- Arabic + RTL
  await go('/')
  await ev(`document.querySelector('.nav__actions .lang-switch__btn[lang=ar]').click()`)
  await wait(400)
  await crash(true)
  await navClick('/initiatives')
  check('AR: fallback shown', await fallbackShown())
  check('AR: dir=rtl lang=ar', (await ev('document.documentElement.dir')) === 'rtl' && (await ev('document.documentElement.lang')) === 'ar')
  check('AR: title', (await fallbackText('h1')) === 'حدث خطأ ما', await fallbackText('h1'))
  check(
    'AR: message',
    (await fallbackText('.empty-state__text')) ===
      'حالت مشكلة غير متوقعة دون تحميل هذه الصفحة. يمكنك المحاولة مرة أخرى أو العودة إلى الصفحة الرئيسية.',
  )
  check('AR: retry button', (await fallbackText('.btn--primary')) === 'حاول مرة أخرى')
  check('AR: home link', (await fallbackText('a.btn')) === 'العودة إلى الرئيسية')
  check('AR: tab title', (await ev('document.title')) === 'حدث خطأ ما | ATHAR', await ev('document.title'))
  const latin = await latinIn(`document.querySelector('main .error-fallback')`)
  check('AR: no Latin words in the fallback', latin.length === 0, latin.join(', '))
  check('AR: actions laid out right-to-left', await ev(`(()=>{const [retry,home]=document.querySelectorAll('main .error-fallback .empty-state__action > *');return retry.getBoundingClientRect().left > home.getBoundingClientRect().left})()`))

  await ev(`document.querySelector('.nav__actions .lang-switch__btn[lang=en]').click()`)
  await wait(400)
  check('Switching language updates the fallback live', (await fallbackText('h1')) === 'Something went wrong' && (await ev('document.documentElement.dir')) === 'ltr')
  await ev(`document.querySelector('.nav__actions .lang-switch__btn[lang=ar]').click()`)
  await wait(400)

  // ---------- Small screens
  for (const [width, height] of [
    [375, 800],
    [820, 1180],
  ]) {
    await viewport(width, height, width < 600)
    await wait(300)
    check(`No horizontal overflow ${width}px AR fallback`, await page.noOverflow())
  }
  await viewport(1440, 900)
  await crash(false)
  await clickRetry()
  check('AR: retry recovers', (await h1()) === 'استكشف فرص التطوع' && !(await fallbackShown()), await h1())

  // ---------- Only the expected crashes were logged
  const unexpected = page.errors.filter((e) => !e.includes(CRASH_MESSAGE))
  check('No unexpected console errors/warnings', unexpected.length === 0, unexpected.join(' / '))
}
