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
import { cancelConfirmKey } from '../utils/availability.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import Icon from './Icon.jsx'

/**
 * Join / cancel registration for one initiative (details page sidebar).
 *
 * - Visitors: links to Login/Register that bring them back to this panel.
 *   Nothing is joined automatically — they confirm by pressing Join here.
 * - Logged in: Join button; once joined, a status + Cancel (with confirmation).
 * - Full, ended or without an announced date (and not joined): a status
 *   message and a disabled button, for visitors too. The registration
 *   service enforces the same rules, so a join from an out-of-date page is
 *   refused with a notice.
 *
 * `availability` comes from useAuth().getAvailability(initiative).
 */
export default function JoinPanel({ initiative, availability }) {
  const { t, pick, formatDate } = useLanguage()
  const { user, getRegistration, joinInitiative, cancelRegistration } = useAuth()
  const notify = useNotice()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [joining, setJoining] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [statusRef, focusStatus] = useFocusAfterRender()

  const registration = user ? getRegistration(initiative.id) : null
  const returnTo = `${initiativePath(initiative.id)}#${JOIN_ANCHOR}`

  const handleJoin = async () => {
    if (joining) return
    setJoining(true)
    try {
      const result = await joinInitiative(initiative.id)
      if (result.ok) {
        notify('notices.joined', { tone: 'success', params: { title: initiative.title } })
      } else if (result.error === 'alreadyJoined') {
        notify('notices.alreadyJoined', { tone: 'info' })
      } else if (result.error === 'full') {
        notify('notices.joinFull', { tone: 'error', params: { title: initiative.title } })
      } else if (result.error === 'ended') {
        notify('notices.joinEnded', { tone: 'error', params: { title: initiative.title } })
      } else if (result.error === 'unscheduled') {
        notify('notices.joinUnscheduled', { tone: 'error', params: { title: initiative.title } })
      } else if (result.error === 'notLoggedIn') {
        notify('notices.sessionEnded', { tone: 'error' })
      } else {
        notify('notices.joinFailed', { tone: 'error' })
      }
    } catch (error) {
      console.error('Could not join initiative', error.code ?? error.message)
      notify('notices.joinFailed', { tone: 'error' })
    } finally {
      setJoining(false)
      focusStatus()
    }
  }

  const handleCancel = async () => {
    setConfirmOpen(false)
    setCancelling(true)
    try {
      const result = await cancelRegistration(initiative.id)
      if (result.ok) {
        notify('notices.cancelled', { tone: 'success', params: { title: initiative.title } })
      } else if (result.error === 'notLoggedIn') {
        notify('notices.sessionEnded', { tone: 'error' })
      } else {
        notify('notices.cancelFailed', { tone: 'error' })
      }
    } catch (error) {
      console.error('Could not cancel initiative registration', error.code ?? error.message)
      notify('notices.cancelFailed', { tone: 'error' })
    } finally {
      setCancelling(false)
      focusStatus()
    }
  }

  const closed = !registration && !availability.canJoin
  // 'full' | 'ended' | 'unscheduled' (only used when closed)
  const closedKey = availability.status === 'open' ? 'full' : availability.status
  const closedIcon = { ended: 'calendar', unscheduled: 'clock' }[closedKey] ?? 'users'

  let content
  if (closed) {
    content = (
      <>
        <p className={`join__status join__status--${closedKey}`}>
          <Icon name={closedIcon} size={18} />
          {t(`initiatives.${closedKey}`)}
        </p>
        <h2 id="join-title" className="details__panel-title" ref={statusRef} tabIndex={-1}>
          {t(`join.${closedKey}Title`)}
        </h2>
        <p id="join-closed-text">{t(`join.${closedKey}Text`)}</p>
        <div className="join__actions">
          <button type="button" className="btn btn--accent" disabled aria-describedby="join-closed-text">
            {t(`join.${closedKey}Button`)}
          </button>
        </div>
      </>
    )
  } else if (!user) {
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
          <button type="button" className="btn btn--accent" onClick={handleJoin} disabled={joining}>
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
          <button
            type="button"
            className="btn btn--light-outline"
            onClick={() => setConfirmOpen(true)}
            disabled={cancelling}
          >
            {t('join.cancel')}
          </button>
        </div>
      </>
    )
  }

  return (
    <section
      id={JOIN_ANCHOR}
      className={`details__panel details__panel--cta ${registration ? 'is-joined' : ''} ${closed ? 'is-closed' : ''}`}
      aria-labelledby="join-title"
    >
      {content}
      <Link to={EXPLORE_PATH} className="join__browse">
        {t('details.browseMore')}
      </Link>

      <ConfirmDialog
        open={confirmOpen}
        title={t('join.confirmTitle')}
        message={t(cancelConfirmKey(availability.status), { title: pick(initiative.title) })}
        confirmLabel={t('join.confirmYes')}
        cancelLabel={t('join.confirmNo')}
        onConfirm={handleCancel}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  )
}
