import { useEffect } from 'react'
import { AuthProvider } from './auth/AuthProvider.jsx'
import { useAuth } from './auth/useAuth.js'
import AppErrorBoundary from './components/AppErrorBoundary.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import ErrorFallback from './components/ErrorFallback.jsx'
import Footer from './components/Footer.jsx'
import Navbar from './components/Navbar.jsx'
import AdminPage from './pages/AdminPage.jsx'
import { ACCOUNT_PATH, LOGIN_PATH, withRedirect } from './data/navigation.js'
import { LanguageProvider } from './i18n/LanguageProvider.jsx'
import { useLanguage } from './i18n/useLanguage.js'
import { NoticeProvider } from './notice/NoticeProvider.jsx'
import { useNotice } from './notice/useNotice.js'
import ChatBot from './components/ChatBot.jsx'
import { ThemeProvider } from './theme/ThemeProvider.jsx'
import ExplorePage from './pages/ExplorePage.jsx'
import HomePage from './pages/HomePage.jsx'
import InitiativeDetailsPage from './pages/InitiativeDetailsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import MyInitiativesPage from './pages/MyInitiativesPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import DonatePage from './pages/DonatePage.jsx'
import DonationResultPage from './pages/DonationResultPage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import AccountPage from './pages/AccountPage.jsx'
import { matchPath } from './router/matchPath.js'
import { RouterProvider } from './router/RouterProvider.jsx'
import { useRouter } from './router/useRouter.js'
import './App.css'

/** Route table — first match wins. `requiresAuth` pages redirect visitors to Login. */
const ROUTES = [
  { path: '/', Page: HomePage },
  { path: '/initiatives', Page: ExplorePage },
  { path: '/initiatives/:id', Page: InitiativeDetailsPage },
  { path: '/login', Page: LoginPage },
  { path: '/register', Page: RegisterPage },
  { path: '/donate', Page: DonatePage },
  { path: '/donation-result', Page: DonationResultPage },
  { path: '/about', Page: AboutPage },
  { path: '/my-initiatives', Page: MyInitiativesPage, requiresAuth: true },
  { path: ACCOUNT_PATH, Page: AccountPage, requiresAuth: true },
  { path: '/admin', Page: AdminPage },
]

function resolveRoute(pathname) {
  for (const route of ROUTES) {
    const params = matchPath(route.path, pathname)
    if (params) return { ...route, params }
  }
  return { Page: NotFoundPage, params: {} }
}

/** Sends visitors to /login?redirect=<this page>, replacing the history entry. */
function RedirectToLogin() {
  const { location, navigate } = useRouter()
  const notify = useNotice()

  useEffect(() => {
    notify('notices.loginRequired', { tone: 'info' })
    navigate(withRedirect(LOGIN_PATH, `${location.pathname}${location.search}${location.hash}`), {
      replace: true,
    })
  }, [location, navigate, notify])

  return null
}

function Layout() {
  const { t } = useLanguage()
  const { location } = useRouter()
  const { isAuthenticated, authStatus, authError, registrationError, refreshAuth } = useAuth()
  const notify = useNotice()

  const { Page, params, requiresAuth } = resolveRoute(location.pathname)
  const blocked = requiresAuth && authStatus === 'ready' && !isAuthenticated
  const waitingForAuth = requiresAuth && authStatus === 'loading'
  const authUnavailable = requiresAuth && authStatus === 'error'
  const registrationLoadFailed = Boolean(registrationError)

  useEffect(() => {
    if (registrationLoadFailed) {
      notify('notices.registrationLoadFailed', { tone: 'error' })
    }
  }, [registrationLoadFailed, notify])

  return (
    <>
      <a href="#main-content" className="skip-link">
        {t('common.skipToContent')}
      </a>
      <Navbar />
      <main id="main-content" tabIndex={-1}>
        {/* A page that crashes shows a friendly message; navbar and footer keep working,
            and navigating to another page clears the error. */}
        <ErrorBoundary
          name="Page"
          resetKeys={[location.pathname]}
          fallback={({ error, reset }) => <ErrorFallback error={error} onRetry={reset} />}
        >
          {authUnavailable ? (
            <ErrorFallback error={authError} onRetry={refreshAuth} />
          ) : waitingForAuth ? (
            <p className="container section" role="status">{t('common.loading')}</p>
          ) : blocked ? (
            <RedirectToLogin />
          ) : (
            <Page key={location.pathname} params={params} />
          )}
        </ErrorBoundary>
      </main>
      <Footer />
      {location.pathname !== '/admin' ? <ChatBot /> : null}
    </>
  )
}

export default function App() {
  return (
    <AppErrorBoundary>
      <LanguageProvider>
        <ThemeProvider>
          <RouterProvider>
            <AuthProvider>
              <NoticeProvider>
                <Layout />
              </NoticeProvider>
            </AuthProvider>
          </RouterProvider>
        </ThemeProvider>
      </LanguageProvider>
    </AppErrorBoundary>
  )
}
