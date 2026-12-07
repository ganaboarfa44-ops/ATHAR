export default function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  align = 'center',
  light = false,
  titleAs: Title = 'h2',
}) {
  return (
    <header className={`section-heading section-heading--${align} ${light ? 'section-heading--light' : ''}`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <Title id={id} className="section-heading__title">
        {title}
      </Title>
      {description && <p className="section-heading__description">{description}</p>}
    </header>
  )
}
