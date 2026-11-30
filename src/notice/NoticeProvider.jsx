import { useCallback, useMemo, useState } from 'react'
import Notice from '../components/Notice.jsx'
import { NoticeContext } from './NoticeContext.js'

let noticeId = 0

/** Owns the single toast message shown at the bottom of the screen. */
export function NoticeProvider({ children }) {
  const [notice, setNotice] = useState(null)

  const notify = useCallback((key, { tone = 'info', params } = {}) => {
    setNotice({ id: ++noticeId, key, tone, params })
  }, [])
  const dismiss = useCallback(() => setNotice(null), [])

  const value = useMemo(() => notify, [notify])

  return (
    <NoticeContext.Provider value={value}>
      {children}
      <Notice notice={notice} onClose={dismiss} />
    </NoticeContext.Provider>
  )
}
