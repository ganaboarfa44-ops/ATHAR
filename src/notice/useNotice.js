import { useContext } from 'react'
import { NoticeContext } from './NoticeContext.js'

/**
 * Show a short toast message (translated on render).
 *
 *   const notify = useNotice()
 *   notify('notices.joined', { tone: 'success', params: { title: initiative.title } })
 */
export function useNotice() {
  const context = useContext(NoticeContext)
  if (!context) {
    throw new Error('useNotice must be used inside <NoticeProvider>')
  }
  return context
}
