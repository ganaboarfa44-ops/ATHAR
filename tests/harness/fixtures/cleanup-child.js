/**
 * Child process used by harness.test.js. It installs the same cleanup handlers
 * as tests/e2e/run.js, launches one headless Chrome, prints its pid and temp
 * profile, then ends the way the mode says:
 *
 *   sigint  deliver SIGINT to itself (what Ctrl+C does)
 *   crash   throw an uncaught error
 *   wait    stay alive until a real signal arrives (POSIX only)
 */
import { installCleanupHandlers, launchChrome } from '../../e2e/harness.js'

const mode = process.argv[2]
installCleanupHandlers({ onInterrupt: () => console.log('onInterrupt ran') })

const chrome = await launchChrome()
console.log(JSON.stringify({ pid: chrome.child.pid, profile: chrome.profile }))

if (mode === 'sigint') {
  process.emit('SIGINT', 'SIGINT')
} else if (mode === 'crash') {
  throw new Error('simulated crash while Chrome is running')
} else {
  setInterval(() => {}, 1000)
}
