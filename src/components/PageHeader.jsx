/** Header band for inner pages (Explore, Details, …). Renders the page <h1>. */
export default function PageHeader({ id, eyebrow, title, description, children, compact = false }) {
  return (
    <section className={`page-header ${compact ? 'page-header--compact' : ''}`} aria-labelledby={id}>
      <div className="container page-header__inner">
        {eyebrow && <p className="eyebrow eyebrow--pill">{eyebrow}</p>}
        <h1 id={id} className="page-header__title">
          {title}
        </h1>
        {description && <p className="page-header__description">{description}</p>}
        {children}
      </div>
    </section>
  )
}
