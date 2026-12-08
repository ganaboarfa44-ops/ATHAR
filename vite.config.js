import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import chatHandler from './api/chat.js'
import adminLoginHandler from './api/admin/login.js'
import adminLogoutHandler from './api/admin/logout.js'
import adminResponsesHandler from './api/admin/responses.js'
import adminSessionHandler from './api/admin/session.js'
import authLoginHandler from './api/auth/login.js'
import authLogoutHandler from './api/auth/logout.js'
import authProfileHandler from './api/auth/profile.js'
import authRegisterHandler from './api/auth/register.js'
import authSessionHandler from './api/auth/session.js'
import registrationsHandler from './api/registrations.js'
import paymobCheckoutHandler from './api/paymob/checkout.js'
import paymobVerifyHandler from './api/paymob/verify.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const [name, value] of Object.entries(env)) {
    if (!process.env[name] && value) process.env[name] = value
  }

  return {
    plugins: [
      react(),
      {
        name: 'athar-chat-api',
        configureServer(server) {
          server.middlewares.use('/api/chat', chatHandler)
          server.middlewares.use('/api/auth', (req, res, next) => {
            const route = new URL(req.url, 'http://localhost').pathname
            const handlers = {
              '/session': authSessionHandler,
              '/register': authRegisterHandler,
              '/login': authLoginHandler,
              '/logout': authLogoutHandler,
              '/profile': authProfileHandler,
            }
            const handler = handlers[route]
            if (handler) return handler(req, res)
            return next()
          })
          server.middlewares.use('/api/registrations', registrationsHandler)
          server.middlewares.use('/api/admin', (req, res, next) => {
            const route = new URL(req.url, 'http://localhost').pathname
            const handlers = {
              '/session': adminSessionHandler,
              '/login': adminLoginHandler,
              '/logout': adminLogoutHandler,
              '/responses': adminResponsesHandler,
            }
            const handler = handlers[route]
            if (handler) return handler(req, res)
            return next()
          })
          server.middlewares.use('/api/paymob', (req, res, next) => {
            const route = new URL(req.url, 'http://localhost').pathname
            const handlers = {
              '/checkout': paymobCheckoutHandler,
              '/verify': paymobVerifyHandler,
            }
            const handler = handlers[route]
            if (handler) return handler(req, res)
            return next()
          })
        },
      },
    ],
  }
})
