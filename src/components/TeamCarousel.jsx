import { useRef, useState } from 'react'
import { TEAM_MEMBERS } from '../data/teamMembers.js'
import { useLanguage } from '../i18n/useLanguage.js'
import SectionHeading from './SectionHeading.jsx'
import './TeamCarousel.css'

export default function TeamCarousel() {
  const { t } = useLanguage()
  const [currentIndex, setCurrentIndex] = useState(0)
  const pointerStart = useRef(null)

  if (!TEAM_MEMBERS.length) return null

  function moveBy(offset) {
    setCurrentIndex((current) => (current + offset + TEAM_MEMBERS.length) % TEAM_MEMBERS.length)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      moveBy(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveBy(-1)
    }
  }

  function handlePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointerStart.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerUp(event) {
    const start = pointerStart.current
    pointerStart.current = null
    if (!start) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaX) < 40 || Math.abs(deltaX) <= Math.abs(deltaY)) return
    moveBy(deltaX < 0 ? 1 : -1)
  }

  return (
    <section
      className="team-carousel-section"
      aria-labelledby="team-carousel-title"
      aria-roledescription={t('team.carousel')}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      <div className="container">
        <SectionHeading
          id="team-carousel-title"
          eyebrow={t('team.eyebrow')}
          title={t('team.title')}
          description={t('team.description')}
        />
        <div className="team-carousel__controls">
          <button
            type="button"
            className="team-carousel__arrow"
            onClick={() => moveBy(-1)}
            aria-label={t('team.previous')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <div
            className="team-carousel__stage"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => { pointerStart.current = null }}
            aria-live="polite"
          >
            <span key={currentIndex} className="team-carousel__name">
              {TEAM_MEMBERS[currentIndex]}
            </span>
          </div>
          <button
            type="button"
            className="team-carousel__arrow"
            onClick={() => moveBy(1)}
            aria-label={t('team.next')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
        <div className="team-carousel__dots" role="group" aria-label={t('team.selectMember')}>
          {TEAM_MEMBERS.map((member, index) => (
            <button
              key={`${member}-${index}`}
              type="button"
              className={`team-carousel__dot${index === currentIndex ? ' is-active' : ''}`}
              aria-label={t('team.showMember', { name: member })}
              aria-pressed={index === currentIndex}
              onClick={() => setCurrentIndex(index)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
