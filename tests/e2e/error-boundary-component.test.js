/**
 * ErrorBoundary components in isolation: a component that throws while
 * rendering, the friendly fallback (English and Arabic), retry, resetKeys,
 * the app-level fallback, and normal rendering when nothing throws.
 *
 * Runs on the Vite dev server against tests/e2e/fixtures/error-boundary/, which
 * renders the real src/components/ErrorBoundary.jsx, ErrorFallback.jsx and
 * AppErrorBoundary.jsx (see that fixture for how it is controlled).
 */
export const name = 'P0: Error Boundary (component)'
export const server = 'dev'

const FIXTURE = '/tests/e2e/fixtures/error-boundary/index.html'

export default async function errorBoundaryComponentSuite({ page, check }) {
  const { ev, go, viewport, latinIn } = page
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  const arm = (id, armed = true) => ev(`window.__fixture.armed[${JSON.stringify(id)}] = ${armed}`)
  const rerender = async () => {
    await ev(`document.querySelector('#rerender').click()`)
    await wait(250)
  }
  const inSection = (id, expression) => ev(`(()=>{const s=document.querySelector('#${id}'); return ${expression}})()`)
  const ok = (id) => inSection(id, `Boolean(s.querySelector('[data-ok="${id}"]'))`)
  const fallbackShown = (id) => inSection(id, `Boolean(s.querySelector('.error-fallback'))`)
  const fallbackText = (id, selector) => inSection(id, `s.querySelector('${selector}')?.textContent.trim() ?? null`)
  const clickRetry = async (id) => {
    await inSection(id, `s.querySelector('.error-fallback .btn--primary').click()`)
    await wait(300)
  }

  await viewport(1280, 900)
  await go(FIXTURE)
  await ev(`localStorage.removeItem('athar.language')`)
  await go(FIXTURE)

  // ---------- Normal rendering is unaffected
  check('Fixture loaded', (await ev('typeof window.__fixture')) === 'object')
  check('No error: children render normally', (await ok('page')) && (await ok('custom')) && (await ok('app')))
  check('No error: no fallback rendered anywhere', (await ev(`document.querySelectorAll('.error-fallback, #custom-fallback, #normal-fallback').length`)) === 0)
  check(
    'No error: boundary adds no wrapper markup',
    (await inSection('normal', 's.innerHTML')) === '<p id="normal-child">Plain child <strong>with markup</strong> (0)</p>',
    await inSection('normal', 's.innerHTML'),
  )
  await rerender()
  check('No error: children keep updating', (await ev(`document.querySelector('#normal-child').textContent`)).endsWith('(1)'))

  // ---------- A component that throws -> friendly fallback (English)
  const errorsBefore = page.errors.length
  await arm('page')
  await rerender()
  check('Throwing component replaced by fallback', (await fallbackShown('page')) && !(await ok('page')))
  check('Other boundaries unaffected', (await ok('custom')) && (await ok('app')))
  check('EN: title', (await fallbackText('page', 'h1')) === 'Something went wrong', await fallbackText('page', 'h1'))
  check(
    'EN: message',
    (await fallbackText('page', '.empty-state__text')) ===
      'An unexpected problem stopped this page from loading. You can try again, or go back to the home page.',
  )
  check('EN: retry button', (await fallbackText('page', '.error-fallback .btn--primary')) === 'Try again')
  check('EN: home link', (await fallbackText('page', '.error-fallback a.btn')) === 'Back to Home')
  check('Fallback is an alert and receives focus', (await inSection('page', `s.querySelector('.error-fallback').getAttribute('role')`)) === 'alert' && (await ev(`document.activeElement?.classList.contains('error-fallback')`)))
  check('Tab title shows the error', (await ev('document.title')) === 'Something went wrong | ATHAR', await ev('document.title'))
  check('onError called with the error and component stack', (await ev(`JSON.stringify(window.__fixture.caught)`)).includes('"message":"Test explosion in page","hasStack":true'))
  const devLog = page.errors.slice(errorsBefore).join(' / ')
  check('Development: error details logged to the console', devLog.includes('[ErrorBoundary] Fixture page caught an error') && devLog.includes('Test explosion in page'), devLog)
  check('Development: technical details available, collapsed', (await inSection('page', `!!s.querySelector('details.error-fallback__details:not([open])') && s.querySelector('details pre').textContent.includes('Test explosion in page')`)))
  check('Technical details are not in the visible message', !(await inSection('page', `s.querySelector('.empty-state').innerText.includes('explosion')`)))

  // ---------- Retry
  await clickRetry('page')
  check('Retry while still failing shows the fallback again', await fallbackShown('page'))
  check('onReset called on retry', (await ev('window.__fixture.resets')) === 1)
  await arm('page', false)
  await clickRetry('page')
  check('Retry after the problem is fixed renders the children again', (await ok('page')) && !(await fallbackShown('page')))
  await arm('page')
  await rerender()
  check('A later error is caught again', await fallbackShown('page'))
  await arm('page', false)
  await clickRetry('page')
  check('...and recovers again', await ok('page'))

  // ---------- resetKeys + custom fallback element
  await arm('custom')
  await rerender()
  check('Custom fallback element rendered', (await inSection('custom', `s.querySelector('#custom-fallback')?.textContent`)) === 'Custom fallback')
  await rerender()
  check('Re-rendering the parent does not clear the error', await inSection('custom', `Boolean(s.querySelector('#custom-fallback'))`))
  await arm('custom', false)
  await ev(`document.querySelector('#change-reset-key').click()`)
  await wait(300)
  check('Changing resetKeys clears the error', (await ok('custom')) && !(await inSection('custom', `Boolean(s.querySelector('#custom-fallback'))`)))

  // ---------- App-level boundary (whole app failed)
  await arm('app')
  await rerender()
  check('App fallback shown', (await inSection('app', `!!s.querySelector('.error-fallback--app')`)) && !(await ok('app')))
  check('App fallback has its own translations', (await fallbackText('app', 'h1')) === 'Something went wrong')
  check('App fallback shows the ATHAR logo', (await fallbackText('app', '.logo__text')) === 'ATHAR')
  check('App fallback home link does a full page load to /', (await inSection('app', `s.querySelector('.error-fallback a.btn').getAttribute('href')`)) === '/')
  await arm('app', false)
  await clickRetry('app')
  check('App fallback retry remounts the app', await ok('app'))

  // ---------- Arabic + RTL
  await ev(`localStorage.setItem('athar.language', 'ar')`)
  await go(FIXTURE)
  await arm('page')
  await arm('app')
  await rerender()
  check('AR: dir=rtl lang=ar', (await ev('document.documentElement.dir')) === 'rtl' && (await ev('document.documentElement.lang')) === 'ar')
  check('AR: title', (await fallbackText('page', 'h1')) === 'حدث خطأ ما', await fallbackText('page', 'h1'))
  check(
    'AR: message',
    (await fallbackText('page', '.empty-state__text')) ===
      'حالت مشكلة غير متوقعة دون تحميل هذه الصفحة. يمكنك المحاولة مرة أخرى أو العودة إلى الصفحة الرئيسية.',
  )
  check('AR: retry button', (await fallbackText('page', '.error-fallback .btn--primary')) === 'حاول مرة أخرى')
  check('AR: home link', (await fallbackText('page', '.error-fallback a.btn')) === 'العودة إلى الرئيسية')
  check('AR: tab title', (await ev('document.title')) === 'حدث خطأ ما | ATHAR', await ev('document.title'))
  check('AR: app fallback translated', (await fallbackText('app', 'h1')) === 'حدث خطأ ما')
  check('AR: text is right-to-left', (await inSection('page', `getComputedStyle(s.querySelector('.empty-state__text')).direction`)) === 'rtl')
  const latin = await latinIn(`document.querySelector('#page .empty-state')`)
  check('AR: no Latin words in the message', latin.length === 0, latin.join(', '))
  check('AR: technical details stay left-to-right', (await inSection('page', `getComputedStyle(s.querySelector('.error-fallback__details pre')).direction`)) === 'ltr')
  await arm('page', false)
  await clickRetry('page')
  check('AR: retry recovers', await ok('page'))
  await arm('app', false)
  await clickRetry('app')

  // ---------- Small screens
  await viewport(375, 800, true)
  await arm('page')
  await rerender()
  check('Mobile (AR): fallback fits without horizontal overflow', await page.noOverflow())
  await arm('page', false)
  await clickRetry('page')
  await viewport(1280, 900)

  await ev(`localStorage.removeItem('athar.language')`)
}
