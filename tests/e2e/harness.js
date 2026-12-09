/**
 * Tiny headless-Chrome harness for the ATHAR browser tests.
 *
 * Talks to Chrome directly over the DevTools Protocol using Node's built-in
 * fetch and WebSocket (Node 22+), so no test packages need to be installed.
 * Chrome is found automatically or via the CHROME_PATH environment variable.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { constants, tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** How long Chrome gets to start and expose a page target before we give up. */
export const STARTUP_TIMEOUT_MS = 20_000
/** Upper bound for a single DevTools call, so a dead connection can never hang a run. */
const CALL_TIMEOUT_MS = 60_000
const PROFILE_PREFIX = 'athar-e2e-'

/**
 * Every browser this process launched and has not cleaned up yet. Cleanup only
 * ever touches these entries (their own process tree and their own temp
 * profile), never any other Chrome, server or dev server on the machine.
 */
const liveBrowsers = new Set()

/** Number of launched browsers not yet cleaned up (used by the harness tests). */
export const activeBrowserCount = () => liveBrowsers.size

const CHROME_CANDIDATES = {
  win32: [
    `${process.env.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['PROGRAMFILES(X86)']}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env.PROGRAMFILES}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${process.env['PROGRAMFILES(X86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
}

export function findChrome() {
  if (process.env.CHROME_PATH) {
    if (existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
    throw new Error(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`)
  }
  const found = (CHROME_CANDIDATES[process.platform] ?? []).find((path) => path && existsSync(path))
  if (!found) {
    throw new Error('Chrome/Edge not found. Install Google Chrome or set CHROME_PATH to a Chromium-based browser.')
  }
  return found
}

/**
 * Parse the contents of Chrome's DevToolsActivePort file ("<port>\n<path>").
 * Returns undefined for an empty or half-written file, so callers just retry.
 */
export function parseDevToolsPort(contents) {
  const match = /^(\d+)\r?\n/.exec(String(contents ?? ''))
  const port = match ? Number(match[1]) : NaN
  return port > 0 && port < 65536 ? port : undefined
}

/**
 * Wait for Chrome to write its DevTools port. Any read failure (file missing,
 * EBUSY/EPERM while Chrome still holds it on Windows, half-written content)
 * means "not ready yet" and is retried until `timeoutMs` runs out.
 */
export async function waitForDevToolsPort(portFile, { timeoutMs = STARTUP_TIMEOUT_MS, read = readFileSync, hasExited = () => false } = {}) {
  const deadline = Date.now() + timeoutMs
  let lastError
  for (;;) {
    const exited = hasExited()
    if (exited) throw new Error(`Chrome exited during startup (${exited}).`)
    try {
      const port = parseDevToolsPort(read(portFile, 'utf8'))
      if (port) return port
    } catch (error) {
      lastError = error
    }
    if (Date.now() >= deadline) break
    await wait(100)
  }
  const reason = lastError && lastError.code !== 'ENOENT' ? ` Last read error: ${lastError.code ?? lastError.message}.` : ''
  throw new Error(`Chrome did not report its DevTools port within ${timeoutMs / 1000}s.${reason}`)
}

const isRunning = (child) => child.exitCode === null && child.signalCode === null && !child.treeKilled

/** Resolve once `child` has exited, or after `ms` at the latest. */
function waitForExit(child, ms) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return Promise.resolve()
  return new Promise((done) => {
    const timer = setTimeout(done, ms)
    child.once('exit', () => {
      clearTimeout(timer)
      done()
    })
  })
}

/** Force-kill one launched browser and all of its helper processes (only that tree). */
function killTreeSync(child) {
  if (!child.pid || !isRunning(child)) return
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    } else {
      process.kill(-child.pid, 'SIGKILL') // Chrome was started in its own process group.
    }
  } catch {
    try {
      child.kill('SIGKILL')
    } catch {
      // Already gone.
    }
  }
  child.treeKilled = true
}

const isOwnProfile = (profile) =>
  Boolean(profile) && resolve(dirname(profile)) === resolve(tmpdir()) && basename(profile).startsWith(PROFILE_PREFIX)

const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/**
 * Delete a temp profile, but only one this harness created. Right after a
 * forced kill Windows keeps the files locked (EBUSY/EPERM) for a moment, so
 * keep retrying for a few seconds.
 */
async function removeProfile(profile) {
  if (!isOwnProfile(profile)) return
  const deadline = Date.now() + 8000
  for (;;) {
    try {
      rmSync(profile, { recursive: true, force: true })
      return
    } catch (error) {
      if (Date.now() >= deadline) {
        console.warn(`  (could not remove temp profile ${profile}: ${error.code ?? error.message})`)
        return
      }
    }
    await wait(200)
  }
}

/** Same as removeProfile, for exit handlers, which cannot await. */
function removeProfileSync(profile) {
  if (!isOwnProfile(profile)) return
  const deadline = Date.now() + 8000
  for (;;) {
    try {
      rmSync(profile, { recursive: true, force: true })
      return
    } catch (error) {
      if (Date.now() >= deadline) {
        console.warn(`  (could not remove temp profile ${profile}: ${error.code ?? error.message})`)
        return
      }
    }
    sleepSync(200)
  }
}

/**
 * Close a launched browser: ask it to quit, force-kill its process tree if it
 * does not, then delete its temp profile. Safe to call more than once.
 */
export function disposeBrowser(chrome) {
  chrome.disposing ??= (async () => {
    if (isRunning(chrome.child) && chrome.browserUrl) {
      try {
        const browser = await connect(chrome.browserUrl, undefined, { timeoutMs: 2000 })
        await Promise.race([browser.send('Browser.close', {}, 2000), wait(2000)]).catch(() => {})
        browser.ws.close()
      } catch {
        // Fall back to killing the process tree below.
      }
      await waitForExit(chrome.child, 3000)
    }
    killTreeSync(chrome.child)
    await waitForExit(chrome.child, 3000)
    await removeProfile(chrome.profile)
    liveBrowsers.delete(chrome)
  })()
  return chrome.disposing
}

/** Close every browser this process launched (gracefully where possible). */
export function disposeAllBrowsers() {
  return Promise.all([...liveBrowsers].map(disposeBrowser))
}

/**
 * Synchronous last-resort cleanup for process exit: force-kill every browser
 * this process launched and delete their temp profiles.
 */
export function disposeAllBrowsersSync() {
  for (const chrome of liveBrowsers) killTreeSync(chrome.child)
  for (const chrome of liveBrowsers) {
    removeProfileSync(chrome.profile)
    liveBrowsers.delete(chrome)
  }
}

let cleanupInstalled = false

/**
 * Make Ctrl+C, termination signals and unexpected exits clean up everything
 * this process launched. `onInterrupt` runs first (e.g. to close the server).
 */
export function installCleanupHandlers({ onInterrupt } = {}) {
  if (cleanupInstalled) return
  cleanupInstalled = true
  process.on('exit', disposeAllBrowsersSync)
  let interrupted = false
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
    if (!constants.signals[signal]) continue
    process.on(signal, async () => {
      const code = 128 + constants.signals[signal]
      if (interrupted) {
        // Second Ctrl+C: stop waiting and force everything down now.
        disposeAllBrowsersSync()
        process.exit(code)
      }
      interrupted = true
      console.error(`\nReceived ${signal}: stopping the test server and browsers...`)
      try {
        onInterrupt?.()
      } catch {
        // Exiting anyway; the process exit releases the server port.
      }
      await Promise.race([disposeAllBrowsers(), wait(15_000)])
      disposeAllBrowsersSync() // anything the graceful close did not finish
      process.exit(code)
    })
  }
}

/**
 * Start a fresh headless browser with an empty temp profile. If any startup
 * step fails, the browser and its profile are cleaned up before rethrowing.
 */
export async function launchChrome({ chromePath, timeoutMs = STARTUP_TIMEOUT_MS } = {}) {
  const executable = chromePath ?? findChrome()
  const profile = mkdtempSync(join(tmpdir(), PROFILE_PREFIX))
  const child = spawn(
    executable,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--disable-extensions',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore', windowsHide: true, detached: process.platform !== 'win32' },
  )
  const chrome = { child, profile, pageUrl: undefined, browserUrl: undefined }
  liveBrowsers.add(chrome)

  let spawnError
  child.once('error', (error) => {
    spawnError = error
  })
  const hasExited = () => {
    if (spawnError) return spawnError.code ?? spawnError.message
    if (child.exitCode !== null) return `exit code ${child.exitCode}`
    if (child.signalCode !== null) return child.signalCode
    return false
  }

  try {
    const deadline = Date.now() + timeoutMs
    // Chrome writes the port it picked to <profile>/DevToolsActivePort.
    const port = await waitForDevToolsPort(join(profile, 'DevToolsActivePort'), { timeoutMs, hasExited })

    let lastError
    while (!chrome.pageUrl) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()
        chrome.pageUrl = targets.find((target) => target.type === 'page')?.webSocketDebuggerUrl
        if (!chrome.pageUrl) lastError = new Error('no page target yet')
      } catch (error) {
        lastError = error
      }
      if (chrome.pageUrl) break
      const exited = hasExited()
      if (exited) throw new Error(`Chrome exited during startup (${exited}).`)
      if (Date.now() >= deadline) throw new Error(`No page target found in Chrome: ${lastError?.message}`)
      await wait(100)
    }
    const version = await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(5000) })).json()
    chrome.browserUrl = version.webSocketDebuggerUrl
    return chrome
  } catch (error) {
    await disposeBrowser(chrome)
    throw error
  }
}

function connect(url, onEvent = () => {}, { timeoutMs = 10_000 } = {}) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    let id = 0
    const pending = new Map()
    const failAll = (error) => {
      for (const { fail } of pending.values()) fail(error)
      pending.clear()
    }
    const openTimer = setTimeout(() => {
      reject(new Error(`DevTools connection timed out: ${url}`))
      ws.close()
    }, timeoutMs)
    ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data)
      if (message.id && pending.has(message.id)) {
        pending.get(message.id).done(message)
        pending.delete(message.id)
      } else if (message.method) {
        onEvent(message)
      }
    })
    ws.addEventListener('error', () => {
      clearTimeout(openTimer)
      reject(new Error(`DevTools connection failed: ${url}`))
    })
    ws.addEventListener('close', () => {
      clearTimeout(openTimer)
      reject(new Error(`DevTools connection closed: ${url}`))
      failAll(new Error('DevTools connection closed'))
    })
    ws.addEventListener('open', () => {
      clearTimeout(openTimer)
      resolve({
        ws,
        send: (method, params = {}, callTimeoutMs = CALL_TIMEOUT_MS) =>
          new Promise((done, fail) => {
            if (ws.readyState !== WebSocket.OPEN) {
              fail(new Error(`${method}: DevTools connection is not open`))
              return
            }
            const callId = ++id
            const timer = setTimeout(() => {
              pending.delete(callId)
              fail(new Error(`${method}: no response from Chrome within ${callTimeoutMs / 1000}s`))
            }, callTimeoutMs)
            pending.set(callId, {
              done: (message) => {
                clearTimeout(timer)
                done(message)
              },
              fail: (error) => {
                clearTimeout(timer)
                fail(error)
              },
            })
            ws.send(JSON.stringify({ id: callId, method, params }))
          }),
      })
    })
  })
}

/**
 * Browser script that shifts the page's clock to `today` (a "YYYY-MM-DD" local
 * date, around noon) while time keeps running, so date rules such as "this
 * initiative has ended" do not depend on the real date the tests run on.
 * `window.__setToday(day)` moves it again without a reload.
 */
const clockScript = (today) =>
  `(()=>{if(!window.__setToday){const Real=Date;let offset=0;` +
  `class TestDate extends Real{constructor(...args){if(args.length===0)super(Real.now()+offset);else super(...args)}static now(){return Real.now()+offset}}` +
  `window.__setToday=(day)=>{offset=new Real(day+'T12:00:00').getTime()-Real.now()};window.Date=TestDate}` +
  `window.__setToday(${JSON.stringify(today)})})()`

/**
 * Open a browser page bound to `baseUrl` and return the helpers the suites use.
 * `screenshotDir` (optional) enables `shot(name)`. `chromeOptions` is passed to
 * launchChrome; `afterLaunch(chrome)` is a hook the harness tests use to make a
 * startup step fail after Chrome is running.
 *
 * If anything fails after Chrome has launched, Chrome is closed and its temp
 * profile removed before the error is rethrown.
 */
export async function openPage({ baseUrl, screenshotDir, chromeOptions, afterLaunch, today } = {}) {
  const chrome = await launchChrome(chromeOptions)
  let connection
  try {
    await afterLaunch?.(chrome)
    connection = await connect(chrome.pageUrl, onPageEvent)
    const page = createPage({ baseUrl, screenshotDir, chrome, connection })
    await connection.send('Page.enable')
    await connection.send('Runtime.enable')
    if (today) await page.setToday(today)
    return page
  } catch (error) {
    connection?.ws.close()
    await disposeBrowser(chrome)
    throw error
  }

  function onPageEvent(message) {
    if (!connection) return
    connection.onEvent?.(message)
  }
}

function createPage({ baseUrl, screenshotDir, chrome, connection }) {
  const { ws, send } = connection
  const errors = []
  connection.onEvent = (message) => {
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails
      errors.push(details.exception?.description || details.text)
    }
    if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) {
      errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '))
    }
  }

  const ev = async (expression) => {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (response.result?.exceptionDetails) {
      throw new Error(`${expression}\n  -> ${response.result.exceptionDetails.exception?.description}`)
    }
    return response.result?.result?.value
  }

  const ready = async () => {
    for (let i = 0; i < 60; i++) {
      if (await ev(`document.readyState === 'complete' && document.querySelector('#root')?.children.length > 0`)) break
      await wait(250)
    }
    await wait(350)
  }

  const pressKey = async (key, code, keyCode) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode })
  }

  if (screenshotDir) mkdirSync(screenshotDir, { recursive: true })

  let clockScriptId
  const page = {
    baseUrl,
    errors,
    send,
    ev,
    ready,
    /**
     * Pretend today is `day` ("YYYY-MM-DD") in the browser: applies to the
     * current page immediately (already-rendered UI is not refreshed) and to
     * every page loaded afterwards.
     */
    setToday: async (day) => {
      if (clockScriptId) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clockScriptId })
      const { result } = await send('Page.addScriptToEvaluateOnNewDocument', { source: clockScript(day) })
      clockScriptId = result.identifier
      await ev(clockScript(day))
    },
    /** Load a path (full page load) and wait until React has rendered. */
    go: async (path) => {
      await send('Page.navigate', { url: baseUrl + path })
      await wait(150)
      await ready()
    },
    viewport: (width, height, mobile = false) =>
      send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }),
    shot: async (name, full = true) => {
      if (!screenshotDir) return
      const { result } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full })
      writeFileSync(join(screenshotDir, `${name}.png`), Buffer.from(result.data, 'base64'))
    },
    /** Replace an input's value like a user would (real input events for React). */
    typeInto: async (selector, value, settle = 120) => {
      await ev(`(()=>{const el=document.querySelector(${JSON.stringify(selector)}); el.focus(); el.select && el.select()})()`)
      await pressKey('Backspace', 'Backspace', 8)
      if (value) await send('Input.insertText', { text: value })
      await wait(settle)
    },
    key: async (key, code, keyCode) => {
      await pressKey(key, code, keyCode)
      await wait(250)
    },
    click: async (selector, settle = 450) => {
      await ev(`document.querySelector(${JSON.stringify(selector)}).click()`)
      await wait(settle)
    },
    /** Click the first element matching `selector` whose text contains `label`. */
    clickText: async (selector, label, settle = 450) => {
      await ev(
        `[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.textContent.trim().includes(${JSON.stringify(label)})).click()`,
      )
      await wait(settle)
    },
    text: (selector) => ev(`document.querySelector(${JSON.stringify(selector)})?.textContent.trim() ?? null`),
    path: () => ev('location.pathname + location.search + location.hash'),
    store: (key) => ev(`localStorage.getItem(${JSON.stringify(key)})`),
    noOverflow: () => ev('document.documentElement.scrollWidth <= window.innerWidth'),
    /** Visible Latin words inside `scope` (a JS expression), ignoring the language switcher. */
    latinIn: (scope) =>
      ev(`(()=>{const w=document.createTreeWalker(${scope},NodeFilter.SHOW_TEXT);const out=[];let n;while(n=w.nextNode()){const el=n.parentElement;if(!el||el.closest('.lang-switch'))continue;const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')continue;const m=n.textContent.match(/[A-Za-z]{2,}/g);if(m)out.push(...m)}return [...new Set(out)]})()`),

    /** Close Chrome and delete its temp profile. Safe to call more than once. */
    close: async () => {
      ws.close()
      await disposeBrowser(chrome)
    },
  }

  return page
}

/** Collects PASS/FAIL results for one suite. */
export function createReporter() {
  const results = []
  return {
    results,
    check(name, ok, detail = '') {
      results.push({ name, ok: Boolean(ok), detail: ok ? '' : String(detail ?? '') })
    },
  }
}
