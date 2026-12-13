export function normalizeLoginIdentifier(input) {
  const normalized = String(input ?? '')
    .trim()
    .toLowerCase()

  if (!normalized) {
    return ''
  }

  return normalized.includes('@') ? normalized : `${normalized}@opsdesk.local`
}
