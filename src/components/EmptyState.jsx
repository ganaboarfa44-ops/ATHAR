import Icon from './Icon.jsx'

/** Friendly "nothing here" message with an optional action (button or link). */
export default function EmptyState({ icon = 'search', title, text, action, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`
  return (
    <div className="empty-state">
      <span className="empty-state__icon" aria-hidden="true">
        <Icon name={icon} size={36} />
      </span>
      <Heading className="empty-state__title">{title}</Heading>
      {text && <p className="empty-state__text">{text}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  )
}
