/**
 * Format Postgres / Supabase timestamps for display.
 * Avoids showing 1/1/1970 when the value is null (Date(null) → epoch).
 */
export function formatSupabaseTimestamp(value, kind = 'date') {
  if (value == null || value === '') return '—'
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return kind === 'datetime' ? d.toLocaleString() : d.toLocaleDateString()
}
