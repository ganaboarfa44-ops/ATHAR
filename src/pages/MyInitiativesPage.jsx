import { useMemo, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Icon from '../components/Icon.jsx'
import InitiativeCard from '../components/InitiativeCard.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { getInitiativeById } from '../data/initiatives.js'
import { EXPLORE_PATH, initiativePath } from '../data/navigation.js'
import { useFocusAfterRender } from '../hooks/useFocusAfterRender.js'
import { usePageTitle } from '../hooks/usePageTitle.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useNotice } from '../notice/useNotice.js'
import Link from '../router/Link.jsx'
import { cancelConfirmKey, compareEventDates } from '../utils/availability.js'
import './MyInitiativesPage.css'

/** Initiatives the logged-in volunteer has joined (route is protected in App.jsx). */
export default function MyInitiativesPage() {
  const { t, pick, formatDate } = useLanguage()
  const {
    user,
    registrations,
    registrationError,
    refreshAuth,
    cancelRegistration,
    getAvailability,
  } = useAuth()
  const notify = useNotice()
  const [pendingCancel, setPendingCancel] = useState(null)
  const [summaryRef, focusSummary] = useFocusAfterRender()
  usePageTitle(t('myInitiatives.title'))

  // Joined initiatives that still exist, soonest first.
  const joined = useMemo(
    () =>
      registrations
        .map((entry) => ({ entry, initiative: getInitiativeById(entry.initiativeId) }))
        .filter((item) => item.initiative)
        .sort((a, b) => compareEventDates(a.initiative.date, b.initiative.date)),
    [registrations],
  )

  if (!user) return null

  const confirmCancel = async () => {
    const initiative = pendingCancel
    setPendingCancel(null)
    if (!initiative) return
    let cancelled = false
    try {
      const result = await cancelRegistration(initiative.id)
      if (result.ok) {
        cancelled = true
        notify('notices.cancelled', { tone: 'success', params: { title: initiative.title } })
      } else if (result.error === 'notLoggedIn') {
        notify('notices.sessionEnded', { tone: 'error' })
      } else {
        notify('notices.cancelFailed', { tone: 'error' })
      }
    } catch (error) {
      console.error('Could not cancel initiative registration', error.code ?? error.message)
      notify('notices.cancelFailed', { tone: 'error' })
    }
    if (cancelled) focusSummary()
  }

  return (
    <>
      <PageHeader
        id="my-initiatives-title"
        eyebrow={t('myInitiatives.eyebrow')}
        title={t('myInitiatives.title')}
        description={t('myInitiatives.description', { name: user.name })}
      />

      <section className="my-initiatives" aria-labelledby="my-initiatives-summary">
        <div className="container">
          <div className="my-initiatives__bar">
            <h2 id="my-initiatives-summary" className="my-initiatives__summary" ref={summaryRef} tabIndex={-1}>
              {t('myInitiatives.count', { count: joined.length })}
            </h2>
            {joined.length > 0 && (
              <Link to={EXPLORE_PATH} className="btn btn--outline btn--sm">
                <Icon name="search" size={16} />
                {t('myInitiatives.findMore')}
              </Link>
            )}
          </div>

          {registrationError ? (
            <div role="alert">
              <EmptyState
                icon="alert"
                title={t('myInitiatives.loadFailedTitle')}
                text={t('myInitiatives.loadFailedText')}
                action={
                  <button type="button" className="btn btn--primary" onClick={refreshAuth}>
                    <Icon name="reset" size={18} />
                    {t('errorBoundary.retry')}
                  </button>
                }
              />
            </div>
          ) : joined.length > 0 ? (
            <ul className="cards-grid cards-grid--3 my-initiatives__grid">
              {joined.map(({ entry, initiative }) => (
                <li key={initiative.id}>
                  <InitiativeCard
                    initiative={initiative}
                    className="card--joined"
                    showJoinedBadge={false}
                    footer={
                      <div className="card__footer">
                        <p className="card__joined">
                          <Icon name="check" size={16} />
                          {t('myInitiatives.joinedOn', { date: formatDate(entry.joinedAt) })}
                        </p>
                        <div className="card__footer-actions">
                          <Link
                            to={initiativePath(initiative.id)}
                            className="card__action"
                            aria-describedby={`initiative-${initiative.id}-title`}
                          >
                            {t('initiatives.viewDetails')}
                            <Icon name="arrow" size={16} flip />
                          </Link>
                          <button
                            type="button"
                            className="btn btn--danger-outline btn--sm"
                            onClick={() => setPendingCancel(initiative)}
                            aria-describedby={`initiative-${initiative.id}-title`}
                          >
                            {t('join.cancel')}
                          </button>
                        </div>
                      </div>
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon="compass"
              title={t('myInitiatives.emptyTitle')}
              text={t('myInitiatives.emptyText')}
              action={
                <Link to={EXPLORE_PATH} className="btn btn--primary">
                  {t('myInitiatives.emptyAction')}
                  <Icon name="arrow" size={18} flip />
                </Link>
              }
            />
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        title={t('join.confirmTitle')}
        message={
          pendingCancel
            ? t(cancelConfirmKey(getAvailability(pendingCancel).status), { title: pick(pendingCancel.title) })
            : ''
        }
        confirmLabel={t('join.confirmYes')}
        cancelLabel={t('join.confirmNo')}
        onConfirm={confirmCancel}
        onCancel={() => setPendingCancel(null)}
      />
    </>
  )
}
