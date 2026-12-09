/**
 * Focused tests for the browser-test harness itself: Chrome startup retries
 * and cleanup when startup fails or the run is interrupted.
 *
 *   npm run test:harness
 *
 * Uses Node's built-in test runner. Tests that need a real browser are skipped
 * when Chrome/Edge cannot be found.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  activeBrowserCount,
  findChrome,
  launchChrome,
  openPage,
  parseDevToolsPort,
  waitForDevToolsPort,
} from '../e2e/harness.js'

const here = dirname(fileURLToPath(import.meta.url))

let chromeMissing = false
try {
  findChrome()
} catch (error) {
  chromeMissing = error.message
}

const ebusy = () => Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' })
const profiles = () => new Set(readdirSync(tmpdir()).filter((name) => name.startsWith('athar-e2e-')))

function isAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

/** Processes whose command line mentions this temp profile (i.e. that browser's tree). */
function processesUsingProfile(profile) {
  const marker = basename(profile)
  if (process.platform === 'win32') {
    const out = execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `@(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*${marker}*' }).Count`,
      ],
      { encoding: 'utf8', windowsHide: true },
    )
    return Number(out.trim())
  }
  const out = execFileSync('ps', ['-eo', 'args'], { encoding: 'utf8' })
  return out.split('\n').filter((line) => line.includes(marker)).length
}

async function assertBrowserGone({ pid, profile }, context = '') {
  for (let i = 0; i < 20 && isAlive(pid); i++) await new Promise((done) => setTimeout(done, 100))
  assert.equal(isAlive(pid), false, `Chrome pid ${pid} is still running`)
  assert.equal(processesUsingProfile(profile), 0, 'Chrome helper processes still running')
  assert.equal(existsSync(profile), false, `temp profile not removed: ${profile}${context}`)
}

describe('DevToolsActivePort reading', () => {
  test('parses a complete file and rejects empty or half-written content', () => {
    assert.equal(parseDevToolsPort('9222\n/devtools/browser/abc'), 9222)
    assert.equal(parseDevToolsPort('9222\r\n/devtools/browser/abc'), 9222)
    assert.equal(parseDevToolsPort(''), undefined)
    assert.equal(parseDevToolsPort('92'), undefined) // still being written
    assert.equal(parseDevToolsPort('0\n'), undefined)
    assert.equal(parseDevToolsPort('99999\n'), undefined)
    assert.equal(parseDevToolsPort('junk\n'), undefined)
  })

  test('retries through EBUSY, missing and partial reads', async () => {
    const reads = [
      () => {
        throw Object.assign(new Error('missing'), { code: 'ENOENT' })
      },
      () => {
        throw ebusy()
      },
      () => {
        throw ebusy()
      },
      () => '92',
      () => '9222\n/devtools/browser/abc',
    ]
    let calls = 0
    const port = await waitForDevToolsPort('ignored', { timeoutMs: 5000, read: () => reads[calls++]() })
    assert.equal(port, 9222)
    assert.equal(calls, 5)
  })

  test('gives up at the startup timeout and names the last read error', async () => {
    const started = Date.now()
    await assert.rejects(
      waitForDevToolsPort('ignored', {
        timeoutMs: 400,
        read: () => {
          throw ebusy()
        },
      }),
      /within 0.4s.*EBUSY/,
    )
    const elapsed = Date.now() - started
    assert.ok(elapsed >= 350 && elapsed < 3000, `took ${elapsed}ms`)
  })

  test('stops waiting as soon as the browser process has exited', async () => {
    await assert.rejects(
      waitForDevToolsPort('ignored', { timeoutMs: 10_000, read: () => '', hasExited: () => 'exit code 9' }),
      /exited during startup \(exit code 9\)/,
    )
  })
})

describe('cleanup when Chrome startup fails', () => {
  test('browser that exits immediately: error, no leaked profile', async () => {
    const before = profiles()
    // Node rejects the Chrome flags and exits at once, like a crashing browser.
    await assert.rejects(launchChrome({ chromePath: process.execPath, timeoutMs: 10_000 }), /exited during startup/)
    assert.deepEqual([...profiles()].filter((name) => !before.has(name)), [])
    assert.equal(activeBrowserCount(), 0)
  })

  test('browser executable that cannot be started: error, no crash, no leaked profile', async () => {
    const before = profiles()
    await assert.rejects(launchChrome({ chromePath: join(here, 'no-such-browser.exe'), timeoutMs: 10_000 }), /exited during startup/)
    assert.deepEqual([...profiles()].filter((name) => !before.has(name)), [])
    assert.equal(activeBrowserCount(), 0)
  })

  test('step failing after Chrome launched: Chrome tree killed, profile removed', { skip: chromeMissing }, async () => {
    let launched
    await assert.rejects(
      openPage({
        baseUrl: 'http://127.0.0.1:1',
        afterLaunch: (chrome) => {
          launched = { pid: chrome.child.pid, profile: chrome.profile }
          assert.ok(isAlive(launched.pid), 'Chrome should be running at this point')
          throw new Error('simulated startup failure')
        },
      }),
      /simulated startup failure/,
    )
    await assertBrowserGone(launched)
    assert.equal(activeBrowserCount(), 0)
  })

  test('DevTools connection failing after Chrome launched: Chrome tree killed, profile removed', { skip: chromeMissing }, async () => {
    let launched
    await assert.rejects(
      openPage({
        baseUrl: 'http://127.0.0.1:1',
        afterLaunch: (chrome) => {
          launched = { pid: chrome.child.pid, profile: chrome.profile }
          chrome.pageUrl = 'ws://127.0.0.1:9/devtools/page/missing' // nothing listens there
        },
      }),
      /DevTools connection (failed|closed)/,
    )
    await assertBrowserGone(launched)
    assert.equal(activeBrowserCount(), 0)
  })

  test('normal open and close leaves nothing behind', { skip: chromeMissing }, async () => {
    let launched
    const page = await openPage({
      baseUrl: 'http://127.0.0.1:1',
      afterLaunch: (chrome) => {
        launched = { pid: chrome.child.pid, profile: chrome.profile }
      },
    })
    assert.equal(await page.ev('1 + 1'), 2)
    await page.close()
    await page.close() // second close is a no-op
    await assertBrowserGone(launched)
    assert.equal(activeBrowserCount(), 0)
  })
})

/** Run the fixture child; resolve with its exit code, output and launched browser. */
function runChild(mode, { signalAfterLaunch } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [join(here, 'fixtures', 'cleanup-child.js'), mode], { windowsHide: true })
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error(`child (${mode}) hung\n${stdout}\n${stderr}`))
    }, 30_000)
    child.stdout.on('data', (chunk) => {
      stdout += chunk
      if (signalAfterLaunch && stdout.includes('"pid"')) child.kill(signalAfterLaunch)
    })
    child.stderr.on('data', (chunk) => (stderr += chunk))
    child.on('exit', (code, signal) => {
      clearTimeout(timer)
      const line = stdout.split('\n').find((l) => l.startsWith('{'))
      resolve({ code, signal, stdout, stderr, launched: line && JSON.parse(line) })
    })
  })
}

describe('cleanup when the run is interrupted or crashes', { skip: chromeMissing }, () => {
  test('Ctrl+C (SIGINT): exit 130, Chrome tree killed, profile removed', async () => {
    const result = await runChild('sigint')
    assert.ok(result.launched, `child never launched Chrome:\n${result.stdout}\n${result.stderr}`)
    assert.equal(result.code, 130, result.stderr)
    assert.match(result.stdout, /onInterrupt ran/)
    assert.match(result.stderr, /Received SIGINT/)
    await assertBrowserGone(result.launched, `\n${result.stderr}`)
  })

  test('uncaught error while Chrome runs: Chrome tree killed, profile removed', async () => {
    const result = await runChild('crash')
    assert.ok(result.launched, `child never launched Chrome:\n${result.stdout}\n${result.stderr}`)
    assert.equal(result.code, 1)
    assert.match(result.stderr, /simulated crash/)
    await assertBrowserGone(result.launched, `\n${result.stderr}`)
  })

  test(
    'real SIGTERM from outside: exit 143, Chrome tree killed, profile removed',
    { skip: process.platform === 'win32' && 'Windows cannot deliver catchable signals to another process' },
    async () => {
      const result = await runChild('wait', { signalAfterLaunch: 'SIGTERM' })
      assert.equal(result.code, 143, result.stderr)
      await assertBrowserGone(result.launched, `\n${result.stderr}`)
    },
  )
})
