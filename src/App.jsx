import { useEffect } from 'react'
import { AuthProvider } from './auth/AuthProvider.jsx'
import { useAuth } from './auth/useAuth.js'
import Footer from './components/Footer.jsx'
import Navbar from './components/Navbar.jsx'
import { LOGIN_PATH, withRedirect } from './data/navigation.js'
import { LanguageProvider } from './i18n/LanguageProvider.jsx'
import { useLanguage } from './i18n/useLanguage.js'
import { NoticeProvider } from './notice/NoticeProvider.jsx'
import { useNotice } from './notice/useNotice.js'
import ExplorePage from './pages/ExplorePage.jsx'
import HomePage from './pages/HomePage.jsx'
import InitiativeDetailsPage from './pages/InitiativeDetailsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import MyInitiativesPage from './pages/MyInitiativesPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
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
  { path: '/my-initiatives', Page: MyInitiativesPage, requiresAuth: true },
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
  const { isAuthenticated } = useAuth()

  const { Page, params, requiresAuth } = resolveRoute(location.pathname)
  const blocked = requiresAuth && !isAuthenticated

  return (
    <>
      <a href="#main-content" className="skip-link">
        {t('common.skipToContent')}
      </a>
      <Navbar />
      <main id="main-content" tabIndex={-1}>
        {blocked ? <RedirectToLogin /> : <Page key={location.pathname} params={params} />}
      </main>
      <Footer />
    </>
  )
}

export default function App() {
  return (
    <LanguageProvider>
      <RouterProvider>
        <AuthProvider>
          <NoticeProvider>
            <Layout />
          </NoticeProvider>
        </AuthProvider>
      </RouterProvider>
    </LanguageProvider>
  )
}
