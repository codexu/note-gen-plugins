import type { SearchNotesResult } from '@notegen/plugin-api'

// Prefer headings, list entries, table terms and "term: definition" over prose.
function rank(line: string, needle: string) {
  const start = line.trimStart().replace(/^(?:(?:#{1,6}|[-+*>]|\d+[.)])\s+|\|\s*)+/, '')
    .replace(/^[*_\x60]+/, '').toLowerCase()
  if (!start.startsWith(needle)) return 2
  const suffix = start.slice(needle.length).replace(/^[*_\x60]+/, '').trimStart()
  return !suffix || /^[:：|=—–-]/.test(suffix) ? 0 : 1
}

export function definitions(result: SearchNotesResult, term: string, limit: number, maxChars: number, serial: number) {
  const needle = term.toLowerCase()
  return result.matches
    .map(match => ({ match, priority: rank(match.preview, needle) }))
    .sort((a, b) => a.priority - b.priority)
    .slice(0, limit)
    .map(({ match }, index) => {
      const line = ' · L' + match.line
      const text = match.preview.trim().slice(0, maxChars).replace(/[\uD800-\uDBFF]$/, '')
      const title = text.replace(/^[#>*\s|]+/, '').split(/[:：|]/, 1)[0].trim() || term
      return {
        id: serial + '-' + index,
        title: title.slice(0, 100).replace(/[\uD800-\uDBFF]$/, '') || term.slice(0, 100),
        source: match.path.slice(line.length - 300).replace(/^[\uDC00-\uDFFF]/, '') + line,
        text,
      }
    }).filter(item => item.text)
}
