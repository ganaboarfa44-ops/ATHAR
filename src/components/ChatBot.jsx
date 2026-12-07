import { useEffect, useId, useRef, useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'

const STORAGE_KEY = 'athar.chatbot.messages'
const MAX_MESSAGE_LENGTH = 1_000
const MAX_HISTORY_MESSAGES = 4
const MAX_HISTORY_MESSAGE_LENGTH = 500

function readMessages(language) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]')
    if (
      Array.isArray(stored) &&
      stored.length &&
      stored.every((message) =>
        message &&
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.text === 'string',
      )
    ) return stored
  } catch {
    // Ignore invalid or unavailable storage.
  }
  return [{
    id: 'welcome',
    role: 'assistant',
    text: language === 'ar'
      ? 'مرحبًا! أنا مساعد أثر. كيف أقدر أساعدك؟'
      : 'Hi! I’m the ATHAR assistant. How can I help?',
  }]
}

export default function ChatBot() {
  const { language, t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(() => readMessages(language))
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const logRef = useRef(null)
  const sendingRef = useRef(false)
  const instanceId = useId()
  const messageSequence = useRef(0)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)))
    } catch {
      // Chat remains usable if storage is unavailable.
    }
  }, [messages])

  useEffect(() => {
    if (open) logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [messages, open])

  async function send(text) {
    const clean = text.trim()
    if (!clean || sendingRef.current) return
    sendingRef.current = true
    const sequence = ++messageSequence.current
    const userMessage = { id: `${instanceId}-${sequence}-user`, role: 'user', text: clean }
    setMessages((current) => [...current, userMessage])
    setDraft('')
    setIsSending(true)
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          messages: [
            ...messages
              .filter((message) => message.id !== 'welcome')
              .slice(-MAX_HISTORY_MESSAGES)
              .map((message) => ({
                role: message.role,
                content: message.text.slice(-MAX_HISTORY_MESSAGE_LENGTH),
              })),
            { role: 'user', content: clean },
          ],
        }),
      })
      if (!response.ok) throw new Error('Chat service returned an error')
      const result = await response.json()
      if (typeof result.text !== 'string' || !result.text.trim()) {
        throw new Error('Chat service returned an invalid response')
      }
      setMessages((current) => [...current, {
        id: `${instanceId}-${sequence}-assistant`,
        role: 'assistant',
        text: result.text,
      }])
    } catch {
      setMessages((current) => [...current, {
        id: `${instanceId}-${sequence}-assistant`,
        role: 'assistant',
        text: t('chat.error'),
      }])
    } finally {
      sendingRef.current = false
      setIsSending(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    send(draft)
  }

  const prompts = language === 'ar'
    ? ['كيف أنضم؟', 'من صممك؟']
    : ['How do I join?', 'Who designed you?']

  return (
    <aside className="chatbot" aria-label={t('chat.label')}>
      {open ? (
        <section className="chatbot__panel" aria-label={t('chat.title')}>
          <header className="chatbot__header">
            <div>
              <span className="chatbot__status" aria-hidden="true" />
              <h2 className="chatbot__title">{t('chat.title')}</h2>
            </div>
            <button
              type="button"
              className="chatbot__close"
              onClick={() => setOpen(false)}
              aria-label={t('chat.close')}
            >
              <Icon name="close" size={20} />
            </button>
          </header>
          <div className="chatbot__messages" ref={logRef} role="log" aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={`chatbot__message chatbot__message--${message.role}`}>
                <p>{message.text}</p>
              </div>
            ))}
            {isSending ? <div className="chatbot__message chatbot__message--assistant">{t('chat.thinking')}</div> : null}
          </div>
          <div className="chatbot__prompts" aria-label={t('chat.suggestions')}>
            {prompts.map((prompt) => (
              <button
                type="button"
                key={prompt}
                onClick={() => send(prompt)}
                disabled={isSending}
              >
                {prompt}
              </button>
            ))}
          </div>
          <form className="chatbot__form" onSubmit={submit}>
            <label className="visually-hidden" htmlFor="athar-chat-input">{t('chat.placeholder')}</label>
            <input
              id="athar-chat-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t('chat.placeholder')}
              autoComplete="off"
              maxLength={MAX_MESSAGE_LENGTH}
              disabled={isSending}
            />
            <button type="submit" aria-label={t('chat.send')} disabled={!draft.trim() || isSending}>
              <Icon name="send" size={20} />
            </button>
          </form>
        </section>
      ) : null}
      <button
        type="button"
        className="chatbot__trigger"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-label={open ? t('chat.close') : t('chat.open')}
      >
        {open ? <Icon name="close" size={24} /> : (
          <>
            <span className="chatbot__trigger-icon"><Icon name="chat" size={24} /></span>
            <span className="chatbot__trigger-label">{t('chat.open')}</span>
          </>
        )}
      </button>
    </aside>
  )
}
