/**
 * Runs the ATHAR browser tests against the production build in dist/.
 *
 *   npm test                         build, then run every suite
 *   node tests/e2e/run.js            run every suite against the existing dist/
 *   node tests/e2e/run.js auth       run only suites whose file name contains "auth"
 *   node tests/e2e/run.js --screenshots   also save PNGs to tests/e2e/screenshots/
 *
 * Each suite gets a fresh headless Chrome with an empty profile, so suites
 * never share Local Storage. Exit code is 1 if any check fails.
 *
 * Suites run against the production build (dist/) unless they export
 * `server = 'dev'`; those get a Vite dev server (started only when needed) so
 * they can load test fixtures from tests/e2e/fixtures/.
 *
 * The browser's date is fixed to TEST_TODAY (time of day still runs) so date
 * rules like "this initiative has ended" give the same results on any day the
 * tests run. A suite can export `today` to start from another date, and call
 * page.setToday() to move it.
 *
 * Accounts, sessions and joins live on the server (api/), so both test servers
 * run the real API handlers against an in-memory test database instead of
 * PostgreSQL (tests/e2e/testApi.js). It is emptied before every suite; suites
 * receive `backend` to seed and inspect it. page.setToday() also moves the
 * server's clock by the same number of days. Other /api routes (chat, admin,
 * Paymob) answer 503: the browser tests never call real external services.
 *
 * Ctrl+C (or SIGTERM) stops the preview server and every Chrome this run
 * launched, deletes their temp profiles, and exits with 130 (143 for SIGTERM).
 * Nothing else is touched: other Chrome windows or `npm run dev` keep running.
 */
import { existsSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createServer, preview } from 'vite'
import { activeBrowserCount, createReporter, disposeAllBrowsersSync, installCleanupHandlers, openPage } from './harness.js'
import { createTestBackend } from './testApi.js'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')
const args = process.argv.slice(2)
const filters = args.filter((arg) => !arg.startsWith('--'))
const screenshotDir = args.includes('--screenshots') ? join(here, 'screenshots') : undefined
const SUITE_TIMEOUT_MS = 5 * 60 * 1000
/**
 * The sample initiative dates roll with "today" (data/initiatives.js); with this
 * fixed date they are the same on every run (e.g. nile-cleanup on 2026-12-12).
 */
const TEST_TODAY = '2026-11-30'

if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.error('dist/ not found. Run "npm run build" first (or use "npm test", which builds for you).')
  process.exit(1)
}

const suiteFiles = readdirSync(here)
  .filter((file) => file.endsWith('.test.js'))
  .filter((file) => filters.length === 0 || filters.some((filter) => file.includes(filter)))
  .sort()

if (suiteFiles.length === 0) {
  console.error(`No suites match: ${filters.join(', ')}`)
  process.exit(1)
}

const testBackend = createTestBackend()
const DAY_MS = 24 * 60 * 60 * 1000
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY_MS)

// Only this run's own server and browsers are cleaned up on interrupt/exit.
let server
let devServer
installCleanupHandlers({
  onInterrupt: () => {
    for (const running of [server, devServer]) {
      running?.httpServer?.closeAllConnections?.()
      running?.httpServer?.close()
    }
  },
})

/** Start this run's own Vite dev server on first use (never the user's `npm run dev`). */
async function devBaseUrl() {
  if (!devServer) {
    // preview() sets NODE_ENV=production for this process; the dev server must
    // run in development mode (import.meta.env.DEV, React's development build).
    process.env.NODE_ENV = 'development'
    devServer = await createServer({
      root,
      mode: 'development',
      logLevel: 'silent',
      cacheDir: 'node_modules/.vite-e2e', // separate from the cache `npm run dev` uses
      plugins: [testBackend.plugin],
      optimizeDeps: { entries: ['tests/e2e/fixtures/**/*.html'] },
      server: { port: 4180, strictPort: false, open: false, hmr: false, watch: null },
    })
    await devServer.listen()
    console.log(`(dev server for fixtures at ${devServer.resolvedUrls.local[0]})`)
  }
  return devServer.resolvedUrls.local[0].replace(/\/$/, '')
}

server = await preview({ root, logLevel: 'silent', plugins: [testBackend.plugin], preview: { port: 4173, strictPort: false, open: false } })
const baseUrl = (server.resolvedUrls?.local?.[0] ?? 'http://localhost:4173/').replace(/\/$/, '')
console.log(`Serving dist/ at ${baseUrl}\n`)

let totalPassed = 0
let totalFailed = 0

try {
  await runSuites()
} finally {
  disposeAllBrowsersSync() // no-op normally: every suite closes its own browser
  await server.close()
  await devServer?.close()
}

console.log(totalFailed === 0 ? `All ${totalPassed} checks passed.` : `${totalFailed} failed, ${totalPassed} passed.`)
if (screenshotDir) console.log(`Screenshots saved to ${screenshotDir}`)
process.exitCode = totalFailed === 0 ? 0 : 1

// Everything is closed by now, so the process should exit on its own. If a
// stray handle still keeps it alive, exit anyway instead of hanging.
setTimeout(() => {
  console.error(`Warning: runner still alive 5s after finishing (${activeBrowserCount()} browsers open); forcing exit.`)
  process.exit(process.exitCode)
}, 5000).unref()

async function runSuites() {
  for (const file of suiteFiles) {
    const suite = await import(pathToFileURL(join(here, file)).href)
    const { results, check } = createReporter()
    console.log(`▶ ${suite.name ?? file}`)
    const started = Date.now()
    let page
    let crash
    try {
      testBackend.reset()
      const startDay = suite.today ?? TEST_TODAY
      page = await openPage({
        baseUrl: suite.server === 'dev' ? await devBaseUrl() : baseUrl,
        screenshotDir,
        today: startDay,
      })
      // Sample dates roll with "today" on both sides (browser and server), so the
      // server's clock moves by the same number of days as the browser's.
      const setBrowserToday = page.setToday
      page.setToday = async (day) => {
        await setBrowserToday(day)
        testBackend.setDayOffset(daysBetween(startDay, day))
      }
      const backend = testBackend.forSuite(page)
      let timer
      await Promise.race([
        suite.default({ page, check, backend }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(`Suite timed out after ${SUITE_TIMEOUT_MS / 1000}s`)), SUITE_TIMEOUT_MS)
        }),
      ]).finally(() => clearTimeout(timer))
    } catch (error) {
      crash = error
    } finally {
      await page?.close()
    }

    for (const result of results) {
      const detail = result.detail ? `  — ${result.detail}` : ''
      console.log(`  ${result.ok ? 'PASS' : 'FAIL'}  ${result.name}${detail}`)
    }
    if (crash) console.log(`  FAIL  Suite stopped early: ${crash.message}`)

    const passed = results.filter((result) => result.ok).length
    const failed = results.length - passed + (crash ? 1 : 0)
    totalPassed += passed
    totalFailed += failed
    console.log(`  ${passed}/${results.length} passed${crash ? ' (suite crashed)' : ''} in ${((Date.now() - started) / 1000).toFixed(1)}s\n`)
  }
}
