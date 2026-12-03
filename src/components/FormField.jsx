import { useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import Icon from './Icon.jsx'

/**
 * Labelled text input with hint, translated error message and (for
 * passwords) a show/hide toggle. `error` is { key, params } or null.
 */
export default function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  error,
  hint,
  icon,
  inputRef,
  ...inputProps
}) {
  const { t } = useLanguage()
  const [reveal, setReveal] = useState(false)
  const isPassword = type === 'password'
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`form-field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id} className="form-field__label">
        {label}
      </label>
      <div className="form-field__control">
        {icon && <Icon name={icon} size={18} className="form-field__icon" />}
        <input
          ref={inputRef}
          id={id}
          name={id}
          type={isPassword && reveal ? 'text' : type}
          className={`form-field__input ${icon ? 'has-icon' : ''} ${isPassword ? 'has-toggle' : ''}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          aria-required="true"
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            className="form-field__toggle"
            onClick={() => setReveal((shown) => !shown)}
            aria-pressed={reveal}
            aria-label={t('auth.showPassword')}
            aria-controls={id}
          >
            <Icon name={reveal ? 'eyeOff' : 'eye'} size={18} />
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className="form-field__error">
          <Icon name="alert" size={16} />
          {t(error.key, error.params)}
        </p>
      )}
      {hint && (
        <p id={hintId} className="form-field__hint">
          {hint}
        </p>
      )}
    </div>
  )
}
