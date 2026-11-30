/**
 * Test fixture (not part of the app build): the real Explore, Initiative
 * Details and My Initiatives pages with four extra initiatives whose data is
 * deliberately broken, to check that missing/invalid dates and missing numbers
 * never crash the UI and are shown/enforced correctly.
 *
 *   ?view=explore (default) | ?view=details&id=<id> | ?view=mine
 *
 * A render error shows #crashed instead of the page.
 */
/* eslint-disable react-refresh/only-export-components -- test entry file; it is never hot-reloaded */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../../../src/index.css'
import '../../../../src/App.css'
import { AuthProvider } from '../../../../src/auth/AuthProvider.jsx'
import ErrorBoundary from '../../../../src/components/ErrorBoundary.jsx'
import { initiatives } from '../../../../src/data/initiatives.js'
import { LanguageProvider } from '../../../../src/i18n/LanguageProvider.jsx'
import { NoticeProvider } from '../../../../src/notice/NoticeProvider.jsx'
import ExplorePage from '../../../../src/pages/ExplorePage.jsx'
import InitiativeDetailsPage from '../../../../src/pages/InitiativeDetailsPage.jsx'
import MyInitiativesPage from '../../../../src/pages/MyInitiativesPage.jsx'
import { RouterProvider } from '../../../../src/router/RouterProvider.jsx'
import { relativeDateKey } from '../../../../src/utils/availability.js'

const content = (en, ar) => ({
  category: 'community',
  governorate: 'cairo',
  title: { en, ar },
  summary: { en: `${en} summary.`, ar: `ملخص ${ar}.` },
  description: { en: `${en} description.`, ar: `وصف ${ar}.` },
})

// Added to the real data list (same module the services use) before rendering.
initiatives.push(
  { id: 'test-no-date', ...content('No Date Initiative', 'مبادرة بلا موعد'), durationHours: 2, volunteersNeeded: 5 },
  { id: 'test-impossible-date', ...content('Impossible Date Initiative', 'مبادرة بموعد مستحيل'), date: '2026-02-30', durationHours: 3, volunteersNeeded: 5 },
  { id: 'test-malformed-date', ...content('Malformed Date Initiative', 'مبادرة بموعد غير صالح'), date: '12/12/2026', durationHours: 3, volunteersNeeded: 5 },
  { id: 'test-missing-numbers', ...content('Missing Numbers Initiative', 'مبادرة بلا أرقام'), date: relativeDateKey(5), durationHours: 'abc' },
)

const params = new URLSearchParams(window.location.search)

function View() {
  const view = params.get('view')
  if (view === 'details') return <InitiativeDetailsPage params={{ id: params.get('id') }} />
  if (view === 'mine') return <MyInitiativesPage />
  return <ExplorePage />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <RouterProvider>
        <AuthProvider>
          <NoticeProvider>
            <main id="main-content" tabIndex={-1}>
              <ErrorBoundary name="Fixture" fallback={<p id="crashed">crashed</p>}>
                <View />
              </ErrorBoundary>
            </main>
          </NoticeProvider>
        </AuthProvider>
      </RouterProvider>
    </LanguageProvider>
  </StrictMode>,
)
