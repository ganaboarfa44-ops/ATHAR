import { getPool } from './db.js'

const MAX_ACTIVE_RESPONSES = 500

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[،؛؟ـ]/g, ' ')
    .replace(/[^a-z\u0600-\u06ff0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeForKeywordMatch(value) {
  return normalizeText(value)
    .split(' ')
    .map((word) => word.replace(/^ال(?=[\u0621-\u064a])/u, ''))
    .join(' ')
}

export function findSavedReply(message, rows, language = 'en') {
  const query = normalizeText(message)
  if (!query) return null

  const exact = rows
    .filter((row) => row.enabled && row.normalized_question === query)
    .sort((a, b) => Number(b.language === language) - Number(a.language === language))
  if (exact.length) return exact[0]

  const paddedQuery = ` ${normalizeForKeywordMatch(message)} `
  const matches = rows.flatMap((row) => {
    if (!row.enabled) return []
    const phrases = [row.question, ...(row.keywords ?? [])]
      .map(normalizeForKeywordMatch)
      .filter(Boolean)
    const phrase = phrases.find((candidate) => paddedQuery.includes(` ${candidate} `))
    return phrase ? [{ row, phrase }] : []
  })
  matches.sort((a, b) =>
    b.phrase.length - a.phrase.length ||
    Number(b.row.language === language) - Number(a.row.language === language),
  )
  return matches[0]?.row ?? null
}

export async function listResponses() {
  const pool = await getPool()
  const result = await pool.query(
    `SELECT id, question, keywords, answer, language, enabled, created_at, updated_at
     FROM athar_chatbot_responses
     ORDER BY updated_at DESC
     LIMIT 500`,
  )
  return result.rows
}

export async function listActiveResponses() {
  const pool = await getPool()
  const result = await pool.query(
    `SELECT id, question, keywords, answer, language, enabled, updated_at,
            normalized_question
     FROM athar_chatbot_responses
     WHERE enabled = true
     ORDER BY updated_at DESC
     LIMIT $1`,
    [MAX_ACTIVE_RESPONSES],
  )
  return result.rows.map((row) => ({
    ...row,
    normalized_question: normalizeText(row.question),
    normalized_keywords: (row.keywords ?? []).map(normalizeText).filter(Boolean),
  }))
}

export async function saveResponse({ id, question, keywords, answer, language, enabled }) {
  const pool = await getPool()
  const normalizedQuestion = normalizeText(question)
  const values = [question, keywords, answer, language, enabled, normalizedQuestion]
  if (id) {
    const result = await pool.query(
      `UPDATE athar_chatbot_responses
       SET question = $2, keywords = $3, answer = $4, language = $5,
           enabled = $6, normalized_question = $7, updated_at = now()
       WHERE id = $1
       RETURNING id, question, keywords, answer, language, enabled, created_at, updated_at`,
      [id, ...values],
    )
    return result.rows[0] ?? null
  }
  const result = await pool.query(
    `INSERT INTO athar_chatbot_responses
       (question, keywords, answer, language, enabled, normalized_question)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, question, keywords, answer, language, enabled, created_at, updated_at`,
    values,
  )
  return result.rows[0]
}

export async function deleteResponse(id) {
  const pool = await getPool()
  const result = await pool.query(
    'DELETE FROM athar_chatbot_responses WHERE id = $1 RETURNING id',
    [id],
  )
  return result.rowCount > 0
}
