/**
 * Phase 3 — accounts (register/login/logout), protected routes, joining and
 * cancelling initiatives, My Initiatives, storage safety, Arabic/RTL and
 * responsive layout.
 *
 * Accounts, sessions and joins are handled by the server (api/auth/*,
 * api/registrations.js). The runner serves those real handlers with an
 * in-memory test database instead of PostgreSQL; `backend` reads what the
 * server stored. Sessions are HttpOnly cookies, read here through DevTools.
 */
export const name = 'Phase 3: Accounts & Initiative Registration'

export default async function authSuite({ page, check, backend }) {
  const { ev, go, ready, typeInto, key, click, clickText, text, path, noOverflow, viewport, shot } = page
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  const submit = async () => {
    await click('form.auth__form button[type=submit]')
    await wait(400)
  }
  const fieldErrors = () => ev(`[...document.querySelectorAll('.form-field__error')].map(e=>e.textContent.trim())`)
  const notice = () => text('.notice p')
  const register = async (fullName, email, password, confirm = password) => {
    await typeInto('#register-name', fullName)
    await typeInto('#register-email', email)
    await typeInto('#register-password', password)
    await typeInto('#register-confirm', confirm)
    await submit()
  }
  const login = async (email, password) => {
    await typeInto('#login-email', email)
    await typeInto('#login-password', password)
    await submit()
  }
  const guestActions = () => ev(`[...document.querySelectorAll('.nav__actions a')].map(a=>a.getAttribute('href')).join(',')`)
  const myCards = () => ev(`document.querySelectorAll('.my-initiatives__grid .card').length`)
  /** Joins stored on the server. */
  const registrations = async () => backend.registrations()
  /** The browser's session cookie as DevTools sees it (null when logged out). */
  const sessionCookie = async () => {
    const { result } = await page.send('Network.getCookies', { urls: [page.baseUrl] })
    const cookies = result?.cookies ?? []
    return cookies.find((cookie) => cookie.name === 'athar_user_session' && cookie.value) ?? null
  }
  const reload = async () => {
    await ev('location.reload()')
    await wait(150)
    await ready()
  }

  await viewport(1440, 900)
  await go('/')
  await ev('localStorage.clear()')
  await go('/')

  // ---------- Navigation for visitors
  check('Navbar Login -> /login', (await guestActions()) === '/login,/register')
  check('Hero secondary CTA -> /register', (await ev(`document.querySelectorAll('.hero__actions a')[1].getAttribute('href')`)) === '/register')
  check('CTA section secondary -> /register', (await ev(`document.querySelectorAll('.cta__actions a')[1].getAttribute('href')`)) === '/register')
  check('No "coming soon" placeholders on Home', !(await ev(`/coming soon|upcoming release/i.test(document.body.innerText)`)))
  await ev('window.__spa = 1')
  await clickText('.nav__actions a', 'Login')
  check('Login opens via SPA navigation', (await path()) === '/login' && (await ev('window.__spa')) === 1)
  check('Login page title + h1', (await text('h1')) === 'Log in to ATHAR' && (await ev('document.title')) === 'Login | ATHAR', await ev('document.title'))
  check('Demo password warning visible', /Never use a real password/.test(await text('.auth__demo')))
  await shot('login-desktop-en')

  // ---------- Protected route without a session
  await go('/my-initiatives')
  check('/my-initiatives redirects to login with redirect', (await path()) === '/login?redirect=%2Fmy-initiatives', await path())
  check('Login-required notice shown', (await notice()) === 'Please log in to view that page.', await notice())
  check('Reason text for My Initiatives', /see the initiatives you have joined/.test((await text('.auth__reason')) ?? ''))

  // ---------- Register validation
  await clickText('.auth__switch a', 'Create one')
  check('Register link keeps redirect', (await path()) === '/register?redirect=%2Fmy-initiatives', await path())
  await submit()
  let errs = await fieldErrors()
  check('Empty register -> 4 required errors', errs.length === 4, errs.join(' | '))
  check('Focus moved to first invalid field', (await ev('document.activeElement.id')) === 'register-name')
  check('aria-invalid + aria-describedby on errors', await ev(`(()=>{const i=document.querySelector('#register-email');return i.getAttribute('aria-invalid')==='true' && i.getAttribute('aria-describedby').includes('register-email-error')})()`))
  await register('Mariam Hassan', 'not-an-email', 'short', 'other')
  errs = await fieldErrors()
  check('Invalid email error', errs.some((e) => e.startsWith('Please enter a valid email')), errs.join(' | '))
  check('Short password error (8 chars)', errs.includes('Your password must be at least 8 characters.'), errs.join(' | '))
  check('Mismatch error', errs.includes('The passwords do not match.'), errs.join(' | '))
  await register('M', 'mariam@example.com', 'volunteer123', 'volunteer123')
  errs = await fieldErrors()
  check('Short name error', errs.length === 1 && errs[0] === 'Your name must be at least 2 characters.', errs.join(' | '))
  await shot('register-errors-en')
  await typeInto('#register-name', 'Mariam Hassan')
  errs = await fieldErrors()
  check('Errors clear live after fixing', errs.length === 0, errs.join(' | '))
  await register('Mariam Hassan', 'Mariam@Example.com', 'volunteer123', 'volunteer123')
  check('Register success -> redirect target /my-initiatives', (await path()) === '/my-initiatives', await path())
  check('Register success notice', (await notice()) === 'Your account has been created. Welcome to ATHAR, Mariam Hassan!', await notice())
  const users = backend.users()
  check('Account saved on the server (email normalized)', users.length === 1 && users[0].email === 'mariam@example.com' && users[0].name === 'Mariam Hassan')
  check('Password stored only as a scrypt hash', !users[0].password_hash.includes('volunteer123') && /^scrypt\$[\w-]+\$[\w-]+$/.test(users[0].password_hash), users[0].password_hash.slice(0, 8))
  check('Browser stores no account data or password', !(await ev(`JSON.stringify({...localStorage})`)).match(/volunteer123|mariam@example\.com|Mariam/))
  const cookie = await sessionCookie()
  check('Session is a signed HttpOnly, SameSite=Strict cookie', Boolean(cookie) && cookie.httpOnly && cookie.sameSite === 'Strict' && cookie.value.startsWith(`${users[0].id}.`), JSON.stringify(cookie && { httpOnly: cookie.httpOnly, sameSite: cookie.sameSite }))
  check('Session cookie not readable by page scripts', !(await ev('document.cookie')).includes('athar_user_session'))
  check('Welcome email queued for the new account', backend.emails().some((email) => email.kind === 'welcome' && email.to === 'mariam@example.com'))
  check('Navbar shows user name', (await text('.nav__user-name')) === 'Mariam Hassan')
  check('Navbar shows My Initiatives link (active)', (await ev(`document.querySelector('.nav__panel [aria-current=page]')?.getAttribute('href')`)) === '/my-initiatives')
  check('Navbar shows Logout, hides Login', await ev(`!!document.querySelector('.nav__actions button') && ![...document.querySelectorAll('.nav__actions a')].some(a=>a.getAttribute('href')==='/login')`))
  check('My Initiatives empty state', (await text('.empty-state__title')) === 'You haven’t joined any initiatives yet')
  check('Empty state links to Explore', (await ev(`document.querySelector('.empty-state a').getAttribute('href')`)) === '/initiatives')
  check('My Initiatives greets user', /Hi Mariam Hassan!/.test(await text('.page-header__description')))
  await go('/')
  check('Hero CTA becomes My Initiatives when logged in', (await ev(`document.querySelectorAll('.hero__actions a')[1].getAttribute('href')`)) === '/my-initiatives')

  // ---------- Session persistence + logout
  await go('/my-initiatives')
  await reload()
  check('Session survives refresh', (await path()) === '/my-initiatives' && (await text('.nav__user-name')) === 'Mariam Hassan')
  await clickText('.nav__actions button', 'Log out')
  check('Logout from protected page -> Home (not Login)', (await path()) === '/', await path())
  check('Logout notice', /logged out/.test((await notice()) ?? ''))
  check('Logout clears session only', (await sessionCookie()) === null && backend.users().length === 1)
  check('Navbar back to Login/Join', (await guestActions()) === '/login,/register')

  // ---------- Duplicate email
  await go('/register')
  await register('Another Person', '  MARIAM@example.com ', 'different99', 'different99')
  errs = await fieldErrors()
  check('Duplicate email prevented (case/space-insensitive)', errs.length === 1 && /already exists/.test(errs[0]), errs.join(' | '))
  check('Still on /register, no new user', (await path()) === '/register' && backend.users().length === 1)
  check('Focus on email after duplicate', (await ev('document.activeElement.id')) === 'register-email')

  // ---------- Login errors
  await go('/login')
  await submit()
  errs = await fieldErrors()
  check('Empty login -> 2 errors', errs.length === 2, errs.join(' | '))
  await login('mariam@example.com', 'wrongpassword')
  check('Wrong password -> invalid credentials alert', (await text('.auth__alert')) === 'The email or password is incorrect. Please try again.')
  check('Alert receives focus, password cleared', await ev(`document.activeElement.classList.contains('auth__alert') && document.querySelector('#login-password').value===''`))
  check('No session after failed login', (await sessionCookie()) === null)
  await login('nobody@example.com', 'volunteer123')
  check('Unknown email -> same generic error', (await text('.auth__alert')) === 'The email or password is incorrect. Please try again.')
  await shot('login-error-en')
  await login('MARIAM@example.com', 'volunteer123')
  check('Valid login -> /my-initiatives by default', (await path()) === '/my-initiatives', await path())
  check('Login success notice', (await notice()) === 'Welcome back, Mariam Hassan! You are now logged in.', await notice())
  await go('/login')
  check('Visiting /login while logged in shows "already logged in"', (await text('h1')) === 'You are already logged in')
  await clickText('.auth__already button', 'Log out')
  check('Logout from "already logged in" view shows login form', (await text('h1')) === 'Log in to ATHAR')

  // ---------- Join flow for visitors: login redirect + return
  await go('/initiatives?category=environment')
  await clickText('.card__action', 'View Details')
  const detailsPath = await path()
  check('Details page opened', detailsPath === '/initiatives/nile-cleanup', detailsPath)
  check('Guest join panel shown', (await text('#join-title')) === 'Want to take part?')
  check('No placeholder "coming soon" in panel', !(await ev(`/coming soon/i.test(document.querySelector('#join-initiative').innerText)`)))
  await clickText('#join-initiative a', 'Log in to join')
  check('Redirected to login preserving initiative', (await path()) === '/login?redirect=%2Finitiatives%2Fnile-cleanup%23join-initiative', await path())
  check('Reason text: join', /join this initiative/.test((await text('.auth__reason')) ?? ''))
  await login('mariam@example.com', 'volunteer123')
  check('Returned to the same initiative after login', (await path()) === '/initiatives/nile-cleanup#join-initiative', await path())
  check('NOT registered automatically', (await registrations()).length === 0)
  check('Join button available', (await text('#join-initiative button')) === 'Join initiative')
  check('Join panel scrolled into view', await ev(`(()=>{const r=document.querySelector('#join-initiative').getBoundingClientRect();return r.top < innerHeight && r.bottom > 0})()`))
  await ev('history.back()')
  await wait(700)
  check('Back after login goes to details page (not login form)', (await path()) === '/initiatives/nile-cleanup', await path())
  await ev('history.forward()')
  await wait(700)

  // ---------- Join, duplicate prevention, persistence
  await clickText('#join-initiative button', 'Join initiative')
  check('Join success notice', (await notice()) === 'You have joined “Nile Corniche Clean-Up Day”.', await notice())
  check('Button state -> joined', (await text('.join__status')) === 'Joined' && (await text('#join-title')) === 'You’re in!')
  check('Focus moved to panel status heading', (await ev('document.activeElement.id')) === 'join-title')
  check('Join button gone after joining', !(await ev(`[...document.querySelectorAll('#join-initiative button')].some(b=>b.textContent.includes('Join initiative'))`)))
  const regs = await registrations()
  check('Registration persisted on the server', regs.length === 1 && regs[0].initiative_id === 'nile-cleanup' && regs[0].user_id === users[0].id)
  check('Participation email queued', backend.emails().some((email) => email.kind === 'participation' && email.to === 'mariam@example.com' && email.initiativeId === 'nile-cleanup'))
  await reload()
  check('Joined state persists after refresh', (await text('#join-title')) === 'You’re in!')
  await shot('details-joined-en')

  // A second join of the same initiative (e.g. from another tab) is refused by the server.
  const duplicateStatus = await ev(`fetch('/api/registrations',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({initiativeId:'nile-cleanup'})}).then(async r=>r.status+' '+(await r.json()).error)`)
  check('Duplicate join refused (409 ALREADY_JOINED)', duplicateStatus === '409 ALREADY_JOINED', duplicateStatus)
  await go('/my-initiatives')
  check('Duplicate entries never shown twice', (await myCards()) === 1 && (await registrations()).length === 1)

  await go('/initiatives/winter-blankets')
  await clickText('#join-initiative button', 'Join initiative')
  await go('/my-initiatives')
  check('My Initiatives lists 2 joined', (await myCards()) === 2)
  check('Count text', (await text('#my-initiatives-summary')) === 'You have joined 2 initiatives')
  check('Cards sorted by date & show joined date', (await ev(`[...document.querySelectorAll('.my-initiatives__grid .card__title')].map(e=>e.textContent).join('|')`)) === 'Nile Corniche Clean-Up Day|Warm Winter Blanket Drive' && /Joined on/.test(await text('.card__joined')))
  check('Card links to details', (await ev(`document.querySelector('.my-initiatives__grid .card__action').getAttribute('href')`)) === '/initiatives/nile-cleanup')
  check('Desktop grid 3 columns', (await ev(`getComputedStyle(document.querySelector('.my-initiatives__grid')).gridTemplateColumns.split(' ').length`)) === 3)
  await shot('my-initiatives-en')

  // ---------- Cancel with confirmation (My Initiatives)
  await clickText('.my-initiatives__grid button', 'Cancel registration')
  check('Confirm dialog opens (modal)', await ev(`document.querySelector('dialog.dialog').open && document.querySelector('dialog.dialog').matches(':modal')`))
  check('Dialog focuses the safe "Keep" button', (await ev('document.activeElement.textContent')) === 'Keep my registration')
  check('Dialog labelled', (await ev(`document.getElementById(document.querySelector('dialog').getAttribute('aria-labelledby')).textContent`)) === 'Cancel your registration?')
  await shot('confirm-dialog-en', false)
  await key('Escape', 'Escape', 27)
  check('Escape closes dialog without cancelling', !(await ev(`document.querySelector('dialog').open`)) && (await myCards()) === 2)
  await clickText('.my-initiatives__grid button', 'Cancel registration')
  await clickText('dialog button', 'Keep my registration')
  check('"Keep" keeps the registration', (await myCards()) === 2)
  await clickText('.my-initiatives__grid button', 'Cancel registration')
  await clickText('dialog button', 'Yes, cancel it')
  check('Confirm removes registration', (await myCards()) === 1 && (await registrations()).length === 1)
  check('Cancelled notice', (await notice()) === 'Your registration for “Nile Corniche Clean-Up Day” has been cancelled.', await notice())
  check('Focus moves to summary after removal', (await ev('document.activeElement.id')) === 'my-initiatives-summary')
  check('Count singular', (await text('#my-initiatives-summary')) === 'You have joined 1 initiative')

  // ---------- Cancel from the details page
  await go('/initiatives/winter-blankets')
  await clickText('#join-initiative button', 'Cancel registration')
  await clickText('dialog button', 'Yes, cancel it')
  check('Cancel on details -> back to Join button', (await text('#join-initiative button')) === 'Join initiative')
  check('All registrations removed', (await registrations()).length === 0)
  await go('/my-initiatives')
  check('Empty state after cancelling all', Boolean(await text('.empty-state__title')))

  // ---------- Registrations survive logout/login
  await go('/initiatives/reading-corners')
  await clickText('#join-initiative button', 'Join initiative')
  await clickText('.nav__actions button', 'Log out')
  check('Logout on details page stays there', (await path()) === '/initiatives/reading-corners')
  check('Registrations kept after logout', (await registrations()).length === 1)
  await go('/login')
  await login('mariam@example.com', 'volunteer123')
  check('Registrations restored after login', (await myCards()) === 1)

  // A second user does not see the first user's registrations.
  await clickText('.nav__actions button', 'Log out')
  await go('/register')
  await register('Omar Ali', 'omar@example.com', 'omarpass99')
  check('Second account: separate registrations', Boolean(await text('.empty-state__title')))
  await clickText('.nav__actions button', 'Log out')

  // ---------- Open-redirect protection
  await go('/login?redirect=%2F%2Fevil.example.com')
  await login('mariam@example.com', 'volunteer123')
  check('Ignores //evil redirect', (await ev('location.origin + location.pathname')) === `${page.baseUrl}/my-initiatives`, await path())
  await clickText('.nav__actions button', 'Log out')
  await go('/login?redirect=https%3A%2F%2Fevil.example.com')
  await login('mariam@example.com', 'volunteer123')
  check('Ignores absolute external redirect', (await ev('location.origin + location.pathname')) === `${page.baseUrl}/my-initiatives`, await path())

  // ---------- Existing routes still fine
  await go('/does-not-exist')
  check('Unknown route -> 404', (await text('h1')) === 'Page not found')
  await go('/initiatives/unknown-id')
  check('Unknown initiative -> not found', (await text('h1')) === 'Initiative not found')
  await go('/initiatives')
  check('Explore still lists 12', (await ev(`document.querySelectorAll('.explore__grid .card').length`)) === 12)
  await go('/')
  check('Home still renders', (await ev(`document.querySelectorAll('#initiatives .card').length`)) === 4)

  // The logged-in desktop header fits at narrow desktop widths.
  for (const width of [960, 1024, 1180, 1440]) {
    await viewport(width, 800)
    await wait(300)
    check(`Header fits at ${width}px (logged in)`, await ev(`(()=>{const n=document.querySelector('.nav');return n.scrollWidth<=n.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth})()`))
  }
  await viewport(1024, 800)
  await shot('header-1024-logged-in', false)
  await viewport(1440, 900)

  // ---------- Arabic
  await ev(`[...document.querySelectorAll('.nav__actions .lang-switch__btn')].find(b=>b.textContent==='AR').click()`)
  await wait(400)
  check('AR: dir=rtl', (await ev('document.documentElement.dir')) === 'rtl')
  check('AR: nav My Initiatives + logout', (await ev(`document.querySelector('.nav__panel').innerText`)).includes('مبادراتي') && (await ev(`[...document.querySelectorAll('.nav__actions button')].some(b=>b.textContent.trim()==='تسجيل الخروج')`)))
  await go('/my-initiatives')
  check('AR: language preserved after reload', (await ev('document.documentElement.lang')) === 'ar')
  check('AR: My Initiatives title', (await text('h1')) === 'مبادراتي')
  check('AR: count plural (one)', (await text('#my-initiatives-summary')) === 'انضممت إلى مبادرة واحدة', await text('#my-initiatives-summary'))
  const latinMy = await page.latinIn('document.querySelector("main")')
  check('AR: no Latin text on My Initiatives (except ATHAR/user name)', latinMy.every((word) => ['ATHAR', 'Mariam', 'Hassan'].includes(word)), latinMy.join(','))
  await shot('my-initiatives-ar')
  await clickText('.my-initiatives__grid button', 'إلغاء التسجيل')
  check('AR: dialog text', (await text('.dialog__title')) === 'هل تريد إلغاء تسجيلك؟' && /«/.test(await text('.dialog__text')))
  await key('Escape', 'Escape', 27)
  await clickText('.nav__actions button', 'تسجيل الخروج')
  await go('/register')
  check('AR: register title', (await text('h1')) === 'أنشئ حساب المتطوع الخاص بك')
  await submit()
  errs = await fieldErrors()
  check('AR: validation errors translated', errs.includes('يرجى إدخال اسمك الكامل.') && errs.includes('يرجى تأكيد كلمة المرور.'), errs.join(' | '))
  await register('سارة', 'sara@example', 'abc', 'abd')
  errs = await fieldErrors()
  check('AR: password plural (8 → few form)', errs.includes('يجب ألا تقل كلمة المرور عن ٨ أحرف.'), errs.join(' | '))
  check('AR: password hint', (await text('#register-password-hint')) === '٨ أحرف على الأقل.', await text('#register-password-hint'))
  const latinRegister = await page.latinIn('document.querySelector("main")')
  check('AR: no Latin in register form (except ATHAR & example email)', latinRegister.every((word) => ['ATHAR', 'name', 'example', 'com', 'sara', 'abc', 'abd'].includes(word)), latinRegister.join(','))
  check('AR: input icon on start (right) side', await ev(`(()=>{const i=document.querySelector('#register-email').getBoundingClientRect(), ic=document.querySelector('#register-email').parentElement.querySelector('.form-field__icon').getBoundingClientRect(); return ic.right > i.right - 50})()`))
  await shot('register-errors-ar')
  await go('/login')
  await login('mariam@example.com', 'bad-password')
  check('AR: invalid credentials', (await text('.auth__alert')) === 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.')
  check('AR: login tab title', (await ev('document.title')) === 'تسجيل الدخول | ATHAR', await ev('document.title'))
  await login('mariam@example.com', 'volunteer123')
  check('AR: login notice', (await notice()) === 'مرحبًا بعودتك يا Mariam Hassan! تم تسجيل دخولك.', await notice())
  await go('/initiatives/nile-cleanup')
  await clickText('#join-initiative button', 'انضم إلى المبادرة')
  check('AR: joined notice', (await notice()) === 'انضممت إلى «يوم تنظيف كورنيش النيل».', await notice())
  await shot('details-joined-ar')

  // ---------- Mobile & tablet
  const memberPages = ['/login', '/register', '/my-initiatives', '/initiatives/nile-cleanup']
  for (const [width, height] of [[375, 812], [820, 1180]]) {
    await viewport(width, height, true)
    for (const memberPage of memberPages) {
      await go(memberPage)
      check(`No horizontal overflow ${width}px AR ${memberPage}`, await noOverflow(), await ev('document.documentElement.scrollWidth'))
    }
  }
  await viewport(375, 812, true)
  await go('/my-initiatives')
  await shot('my-initiatives-mobile-ar')
  check('Mobile: 1 column', (await ev(`getComputedStyle(document.querySelector('.my-initiatives__grid')).gridTemplateColumns.split(' ').length`)) === 1)
  await click('.nav__toggle')
  check('Mobile menu shows user + "Logged in as"', (await ev(`getComputedStyle(document.querySelector('.nav__user-label')).position`)) === 'static' && (await text('.nav__user-name')) === 'Mariam Hassan')
  await shot('mobile-menu-logged-in-ar', false)
  await clickText('.nav__links a', 'مبادراتي')
  check('Mobile menu link closes menu', !(await ev(`document.querySelector('.site-header').classList.contains('is-open')`)))
  await click('.nav__toggle')
  await clickText('.nav__actions button', 'تسجيل الخروج')
  check('Mobile logout works', (await path()) === '/' && !(await ev(`document.querySelector('.site-header').classList.contains('is-open')`)))
  await ev(`document.querySelector('.nav__mobile-tools .lang-switch__btn:not([aria-pressed=true])').click()`)
  await wait(300)
  for (const memberPage of memberPages) {
    await go(memberPage)
    check(`No horizontal overflow 375px EN ${memberPage}`, await noOverflow(), await ev('document.documentElement.scrollWidth'))
  }
  await go('/register')
  await submit()
  await shot('register-mobile-en')
  await click('.nav__toggle')
  await shot('mobile-menu-guest-en', false)
  check('Mobile guest menu: Login + Join links', (await guestActions()) === '/login,/register')

  // ---------- Corrupted / leftover browser data (keys from the old browser-only version, a broken update key)
  await viewport(1440, 900)
  await ev(`localStorage.setItem('athar_users','{broken json'); localStorage.setItem('athar_current_user','"oops"'); localStorage.setItem('athar_initiative_registrations','42'); localStorage.setItem('athar_auth_update','{broken')`)
  const errorsBefore = page.errors.length
  await go('/my-initiatives')
  check('Corrupted storage: no crash, treated as logged out', (await path()).startsWith('/login') && (await text('h1')) === 'Log in to ATHAR')
  await go('/register')
  await register('Fresh User', 'fresh@example.com', 'freshpass1')
  const fresh = backend.findUser('fresh@example.com')
  check('Corrupted storage: can still register (saved on the server)', (await path()) === '/my-initiatives' && Boolean(fresh) && backend.users().length === 3)
  await go('/initiatives/nile-cleanup')
  await clickText('#join-initiative button', 'Join initiative')
  check('Corrupted storage: join saved on the server', backend.countFor('nile-cleanup', fresh.id) === 1)
  check('No errors from corrupted data', page.errors.length === errorsBefore, page.errors.slice(errorsBefore).join(' / '))

  // ---------- localStorage unavailable (must stay last: affects every later page load)
  // A new visitor: the session is a server cookie, so blocking storage alone would not log anyone out.
  await backend.logout()
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}})`,
  })
  await go('/register')
  check('Storage blocked: page renders', (await text('h1')) === 'Create your volunteer account')
  check('Storage blocked: password safety warning still shown', /Never use a real password/.test(await text('.auth__demo')))
  await register('Memory User', 'memory@example.com', 'memorypass1')
  check('Storage blocked: register works', (await path()) === '/my-initiatives' && (await text('.nav__user-name')) === 'Memory User')
  await reload()
  check('Storage blocked: account and session survive a refresh (server-side)', (await path()) === '/my-initiatives' && (await text('.nav__user-name')) === 'Memory User' && Boolean(backend.findUser('memory@example.com')))

  await wait(300)
  check('No console errors/warnings', page.errors.length === 0, page.errors.join(' / '))
}
