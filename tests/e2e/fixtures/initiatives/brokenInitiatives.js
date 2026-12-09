/**
 * Four deliberately broken test initiatives (missing, impossible and
 * malformed dates; missing numbers). Shared by the browser fixture (main.jsx)
 * and the test backend (tests/e2e/testApi.js), so the server sees the same
 * initiatives as the page.
 */
import { relativeDateKey } from '../../../../src/utils/availability.js'

const content = (en, ar) => ({
  category: 'community',
  governorate: 'cairo',
  title: { en, ar },
  summary: { en: `${en} summary.`, ar: `ملخص ${ar}.` },
  description: { en: `${en} description.`, ar: `وصف ${ar}.` },
})

export const brokenInitiatives = [
  { id: 'test-no-date', ...content('No Date Initiative', 'مبادرة بلا موعد'), durationHours: 2, volunteersNeeded: 5 },
  { id: 'test-impossible-date', ...content('Impossible Date Initiative', 'مبادرة بموعد مستحيل'), date: '2026-02-30', durationHours: 3, volunteersNeeded: 5 },
  { id: 'test-malformed-date', ...content('Malformed Date Initiative', 'مبادرة بموعد غير صالح'), date: '12/12/2026', durationHours: 3, volunteersNeeded: 5 },
  { id: 'test-missing-numbers', ...content('Missing Numbers Initiative', 'مبادرة بلا أرقام'), date: relativeDateKey(5), durationHours: 'abc' },
]
