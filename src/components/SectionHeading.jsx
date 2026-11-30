export default function SectionHeading({ id, eyebrow, title, description, align = 'center', light = false }) {
  return (
    <header className={`section-heading section-heading--${align} ${light ? 'section-heading--light' : ''}`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id} className="section-heading__title">
        {title}
      </h2>
      {description && <p className="section-heading__description">{description}</p>}
    </header>
  )
}
