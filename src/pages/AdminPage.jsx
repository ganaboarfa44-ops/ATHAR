import { useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import Icon from '../components/Icon.jsx'
import { useLanguage } from '../i18n/useLanguage.js'
import { usePageTitle } from '../hooks/usePageTitle.js'

const EMPTY_FORM = {
  question: '',
  keywords: '',
  answer: '',
  language: 'ar',
  enabled: true,
}

async function readJson(response) {
  try {
    return await response.json()
  } catch {
    return {}
  }
}

export default function AdminPage() {
  const { t, formatDate } = useLanguage()
  usePageTitle(t('admin.title'))
  const [authenticated, setAuthenticated] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [responses, setResponses] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadResponses() {
    const response = await fetch('/api/admin/responses', { credentials: 'same-origin' })
    const result = await readJson(response)
    if (!response.ok) throw new Error(result.error ?? 'LOAD_FAILED')
    setResponses(result.responses)
  }

  useEffect(() => {
    let active = true
    async function checkSession() {
      try {
        const response = await fetch('/api/admin/session', { credentials: 'same-origin' })
        const result = await readJson(response)
        if (!response.ok) throw new Error(result.error ?? 'LOAD_FAILED')
        if (!active) return
        setAuthenticated(Boolean(result.authenticated))
        if (result.authenticated) await loadResponses()
      } catch (requestError) {
        if (active) setError(requestError.message === 'ADMIN_NOT_CONFIGURED'
          ? t('admin.adminNotConfigured')
          : t('admin.loadFailed'))
      } finally {
        if (active) setCheckingSession(false)
      }
    }
    checkSession()
    return () => { active = false }
  }, [t])

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
  }

  async function login(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const result = await readJson(response)
      if (!response.ok) {
        throw new Error(result.error ?? 'LOGIN_FAILED')
      }
      setUsername('')
      setPassword('')
      setAuthenticated(true)
      try {
        await loadResponses()
      } catch {
        setError(t('admin.loadFailed'))
      }
    } catch (requestError) {
      setError(requestError.message === 'ADMIN_NOT_CONFIGURED'
        ? t('admin.adminNotConfigured')
        : requestError.message === 'INVALID_CREDENTIALS'
          ? t('admin.loginFailed')
          : t('admin.loadFailed'))
      setAuthenticated(false)
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error('LOGOUT_FAILED')
      setAuthenticated(false)
      setResponses([])
      resetForm()
    } catch {
      setError(t('admin.loadFailed'))
    } finally {
      setBusy(false)
    }
  }

  function updateForm(event) {
    const { name, value, checked, type } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  function editResponse(response) {
    setEditingId(response.id)
    setForm({
      question: response.question,
      keywords: response.keywords.join(', '),
      answer: response.answer,
      language: response.language,
      enabled: response.enabled,
    })
    setError('')
    setNotice('')
    document.getElementById('admin-response-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function saveResponse(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    const payload = {
      ...form,
      id: editingId,
      keywords: form.keywords.split(/[,\n;]/).map((keyword) => keyword.trim()).filter(Boolean),
    }
    try {
      const response = await fetch('/api/admin/responses', {
        method: editingId ? 'PUT' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await readJson(response)
      if (!response.ok) throw new Error(result.error ?? 'SAVE_FAILED')
      setResponses((current) => editingId
        ? current.map((item) => item.id === editingId ? result.response : item)
        : [result.response, ...current])
      resetForm()
      setNotice(t('admin.saved'))
    } catch (requestError) {
      setError(requestError.message === 'DUPLICATE_QUESTION'
        ? t('admin.duplicate')
        : t('admin.saveFailed'))
    } finally {
      setBusy(false)
    }
  }

  async function deleteResponse() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/responses', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deletingId }),
      })
      if (!response.ok) throw new Error('DELETE_FAILED')
      setDeletingId(null)
      if (editingId === deletingId) resetForm()
      setResponses((current) => current.filter((item) => item.id !== deletingId))
    } catch {
      setError(t('admin.deleteFailed'))
    } finally {
      setBusy(false)
    }
  }

  if (checkingSession) {
    return <section className="admin-page"><div className="container"><p role="status">{t('admin.loading')}</p></div></section>
  }

  if (!authenticated) {
    return (
      <section className="admin-page">
        <div className="container admin-login">
          <form className="admin-card admin-login__form" onSubmit={login}>
            <span className="admin-card__icon"><Icon name="lock" size={26} /></span>
            <h1>{t('admin.loginTitle')}</h1>
            <label className="form-field__label" htmlFor="admin-username">{t('admin.username')}</label>
            <input
              id="admin-username"
              className="form-field__input"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              maxLength={120}
            />
            <label className="form-field__label" htmlFor="admin-password">{t('admin.password')}</label>
            <input
              id="admin-password"
              className="form-field__input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              maxLength={256}
            />
            {error ? <p className="admin-message admin-message--error" role="alert">{error}</p> : null}
            <button type="submit" className="btn btn--primary" disabled={busy || !username || !password}>
              {busy ? t('admin.loading') : t('admin.signIn')}
            </button>
          </form>
        </div>
      </section>
    )
  }

  return (
    <section className="admin-page">
      <div className="container admin-dashboard">
        <header className="admin-dashboard__header">
          <div>
            <span className="eyebrow">{t('admin.title')}</span>
            <h1>{t('admin.heading')}</h1>
            <p>{t('admin.description')}</p>
          </div>
          <button type="button" className="btn btn--outline" onClick={logout} disabled={busy}>
            <Icon name="logout" size={18} />
            {t('admin.signOut')}
          </button>
        </header>

        {error ? <p className="admin-message admin-message--error" role="alert">{error}</p> : null}
        {notice ? <p className="admin-message admin-message--success" role="status">{notice}</p> : null}

        <div className="admin-dashboard__grid">
          <form id="admin-response-form" className="admin-card admin-form" onSubmit={saveResponse}>
            <h2>{editingId ? t('admin.editReply') : t('admin.addReply')}</h2>
            <label className="form-field__label" htmlFor="admin-question">{t('admin.question')}</label>
            <input
              id="admin-question"
              className="form-field__input"
              name="question"
              value={form.question}
              onChange={updateForm}
              placeholder={t('admin.questionPlaceholder')}
              maxLength={250}
              required
            />
            <label className="form-field__label" htmlFor="admin-keywords">{t('admin.keywords')}</label>
            <input
              id="admin-keywords"
              className="form-field__input"
              name="keywords"
              value={form.keywords}
              onChange={updateForm}
              placeholder={t('admin.keywordsPlaceholder')}
              maxLength={1_600}
            />
            <label className="form-field__label" htmlFor="admin-answer">{t('admin.answer')}</label>
            <textarea
              id="admin-answer"
              className="form-field__input admin-form__answer"
              name="answer"
              value={form.answer}
              onChange={updateForm}
              placeholder={t('admin.answerPlaceholder')}
              maxLength={3_000}
              required
            />
            <label className="form-field__label" htmlFor="admin-language">{t('admin.language')}</label>
            <select
              id="admin-language"
              className="form-field__input"
              name="language"
              value={form.language}
              onChange={updateForm}
            >
              <option value="ar">{t('admin.arabic')}</option>
              <option value="en">{t('admin.english')}</option>
            </select>
            <label className="admin-form__checkbox">
              <input type="checkbox" name="enabled" checked={form.enabled} onChange={updateForm} />
              {t('admin.enabled')}
            </label>
            <div className="admin-form__actions">
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? t('admin.loading') : t('admin.save')}
              </button>
              {editingId ? (
                <button type="button" className="btn btn--ghost" onClick={resetForm} disabled={busy}>
                  {t('admin.cancel')}
                </button>
              ) : null}
            </div>
          </form>

          <div className="admin-responses" aria-live="polite">
            {responses.length === 0 ? <p className="admin-card admin-responses__empty">{t('admin.noReplies')}</p> : null}
            {responses.map((response) => (
              <article className={`admin-card admin-response${response.enabled ? '' : ' admin-response--disabled'}`} key={response.id}>
                <div className="admin-response__meta">
                  <span className="badge">{response.language === 'ar' ? t('admin.arabic') : t('admin.english')}</span>
                  {!response.enabled ? <span className="badge admin-response__disabled">{t('admin.disabled')}</span> : null}
                  <time dateTime={response.updated_at}>
                    {formatDate(new Date(response.updated_at).toISOString())}
                  </time>
                </div>
                <h2>{response.question}</h2>
                {response.keywords.length ? <p className="admin-response__keywords">{response.keywords.join(' · ')}</p> : null}
                <p className="admin-response__answer">{response.answer}</p>
                <div className="admin-response__actions">
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => editResponse(response)}>
                    <Icon name="edit" size={16} />
                    {t('admin.edit')}
                  </button>
                  <button type="button" className="btn btn--danger-outline btn--sm" onClick={() => setDeletingId(response.id)}>
                    <Icon name="close" size={16} />
                    {t('admin.delete')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(deletingId)}
        title={t('admin.confirmDeleteTitle')}
        message={t('admin.confirmDeleteText')}
        confirmLabel={t('admin.confirmDelete')}
        cancelLabel={t('admin.cancel')}
        onCancel={() => setDeletingId(null)}
        onConfirm={deleteResponse}
      />
    </section>
  )
}
