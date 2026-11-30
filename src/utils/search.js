import { getGovernorate } from '../data/governorates.js'
import { translations } from '../i18n/translations.js'

/**
 * Normalise text for forgiving, bilingual matching:
 * - lower-case, strip Latin accents and Arabic diacritics (tashkeel)
 * - unify Arabic letter variants: أ/إ/آ → ا, ة → ه, ى → ي, remove tatweel
 */
export function normalizeText(value = '') {
  return String(value)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ـ/g, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** All searchable text for an initiative, in BOTH languages. */
function searchableText(initiative) {
  const governorate = getGovernorate(initiative.governorate)
  return normalizeText(
    [
      initiative.title.en,
      initiative.title.ar,
      initiative.summary.en,
      initiative.summary.ar,
      initiative.description.en,
      initiative.description.ar,
      translations.en.categories[initiative.category],
      translations.ar.categories[initiative.category],
      governorate.en,
      governorate.ar,
    ].join(' '),
  )
}

/**
 * Filter initiatives by a free-text query, category and governorate.
 * Every word of the query must appear somewhere in the initiative's text,
 * so "cairo clean" or "تنظيف القاهرة" both work regardless of UI language.
 */
export function filterInitiatives(list, { query = '', category = '', governorate = '' } = {}) {
  const words = normalizeText(query).split(' ').filter(Boolean)

  return list.filter((initiative) => {
    if (category && initiative.category !== category) return false
    if (governorate && initiative.governorate !== governorate) return false
    if (words.length === 0) return true
    const haystack = searchableText(initiative)
    return words.every((word) => haystack.includes(word))
  })
}
