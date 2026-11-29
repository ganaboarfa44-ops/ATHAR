import { useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import {
  EXPLORE_PATH,
  JOIN_ANCHOR,
  LOGIN_PATH,
  MY_INITIATIVES_PATH,
  REGISTER_PATH,
  initiativePath,
  withRedirect,
} from '../data/navigation.js'
import { useFocusAfterRender } from '../hooks/useFocusAfterRender.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useNotice } from '../notice/useNotice.js'
import Link from '../router/Link.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import Icon from './Icon.jsx'

/**
 * Join / cancel registration for one initiative (details page sidebar).
 *
 * - Visitors: links to Login/Register that bring them back to this panel.
 *   Nothing is joined automatically — they confirm by pressing Join here.
 * - Logged in: Join button; once joined, a status + Cancel (with confirmation).
 */
export default function JoinPanel({ initiative }) {
  const { t, pick, formatDate } = useLanguage()
  const { user, getRegistration, joinInitiative, cancelRegistration } = useAuth()
  const notify = useNotice()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [statusRef, focusStatus] = useFocusAfterRender()

  const registration = user ? getRegistration(initiative.id) : null
  const returnTo = `${initiativePath(initiative.id)}#${JOIN_ANCHOR}`

  const handleJoin = () => {
    const result = joinInitiative(initiative.id)
    if (result.ok) {
      notify('notices.joined', { tone: 'success', params: { title: initiative.title } })
    } else if (result.error === 'alreadyJoined') {
      notify('notices.alreadyJoined', { tone: 'info' })
    } else {
      notify('notices.sessionEnded', { tone: 'error' })
    }
    focusStatus()
  }

  const handleCancel = () => {
    setConfirmOpen(false)
    const result = cancelRegistration(initiative.id)
    if (result.ok) notify('notices.cancelled', { tone: 'success', params: { title: initiative.title } })
    focusStatus()
  }

  let content
  if (!user) {
    content = (
      <>
        <h2 id="join-title" className="details__panel-title" ref={statusRef} tabIndex={-1}>
          {t('join.guestTitle')}
        </h2>
        <p>{t('join.guestText')}</p>
        <div className="join__actions">
          <Link to={withRedirect(LOGIN_PATH, returnTo)} className="btn btn--accent">
            <Icon name="lock" size={18} />
            {t('join.loginToJoin')}
          </Link>
          <Link to={withRedirect(REGISTER_PATH, returnTo)} className="btn btn--light-outline">
            {t('join.createAccount')}
          </Link>
        </div>
      </>
    )
  } else if (!registration) {
    content = (
      <>
        <h2 id="join-title" className="details__panel-title" ref={statusRef} tabIndex={-1}>
          {t('join.title')}
        </h2>
        <p>{t('join.text', { name: user.name })}</p>
        <div className="join__actions">
          <button type="button" className="btn btn--accent" onClick={handleJoin}>
            <Icon name="plus" size={18} />
            {t('join.button')}
          </button>
        </div>
      </>
    )
  } else {
    content = (
      <>
        <p className="join__status">
          <Icon name="check" size={18} />
          {t('join.joinedBadge')}
        </p>
        <h2 id="join-title" className="details__panel-title" ref={statusRef} tabIndex={-1}>
          {t('join.joinedTitle')}
        </h2>
        <p>
          {t('join.joinedText', { date: formatDate(registration.joinedAt) })}
        </p>
        <div className="join__actions">
          <Link to={MY_INITIATIVES_PATH} className="btn btn--accent">
            {t('join.viewMine')}
            <Icon name="arrow" size={18} flip />
          </Link>
          <button type="button" className="btn btn--light-outline" onClick={() => setConfirmOpen(true)}>
            {t('join.cancel')}
          </button>
        </div>
      </>
    )
  }

  return (
    <section
      id={JOIN_ANCHOR}
      className={`details__panel details__panel--cta ${registration ? 'is-joined' : ''}`}
      aria-labelledby="join-title"
    >
      {content}
      <Link to={EXPLORE_PATH} className="join__browse">
        {t('details.browseMore')}
      </Link>

      <ConfirmDialog
        open={confirmOpen}
        title={t('join.confirmTitle')}
        message={t('join.confirmText', { title: pick(initiative.title) })}
        confirmLabel={t('join.confirmYes')}
        cancelLabel={t('join.confirmNo')}
        onConfirm={handleCancel}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  )
}
