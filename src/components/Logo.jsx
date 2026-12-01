/**
 * ATHAR brand mark: a footprint-like "trace" made of a leaf and a drop,
 * representing the lasting mark (أثر) volunteers leave behind.
 */
export default function Logo({ size = 40, light = false }) {
  return (
    <span className={`logo ${light ? 'logo--light' : ''}`}>
      <svg
        className="logo__mark"
        width={size}
        height={size}
        viewBox="0 0 48 48"
        aria-hidden="true"
        focusable="false"
      >
        <rect width="48" height="48" rx="14" fill="currentColor" className="logo__bg" />
        <path
          d="M24 9c7 6.5 10.5 12.2 10.5 17a10.5 10.5 0 0 1-21 0C13.5 21.2 17 15.5 24 9z"
          fill="#F8F7F2"
        />
        <path
          d="M24 20.5v16M24 27.5l-4.5-4M24 31l4.5-4"
          stroke="#1F6B50"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="35.5" cy="12.5" r="3.5" fill="#E99A52" />
      </svg>
      <span className="logo__text" lang="en" dir="ltr">
        ATHAR
      </span>
    </span>
  )
}
