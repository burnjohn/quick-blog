const WORDS_PER_MINUTE = 200

/** Whole minutes to read an article's HTML description: ceil(words / 200), at least 1 */
export const getReadingTime = (html) => {
  const text = typeof html === 'string' ? html.replace(/<[^>]*>/g, ' ').trim() : ''
  const words = text ? text.split(/\s+/).length : 0
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))
}
