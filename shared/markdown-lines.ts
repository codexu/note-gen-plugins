/** Retain source offsets and original newlines. Never inspect YAML or fenced code as prose. */
export function markdownLines(text: string) {
  const rows: { text: string; start: number; protected: boolean; heading?: { level: number; title: string } }[] = []
  let yaml = /^\uFEFF?---[ \t]*\r?\n/.test(text)
  let fence = ''
  let html = false
  let start = 0
  while (start < text.length) {
    const newline = text.indexOf('\n', start)
    const line = text.slice(start, newline < 0 ? text.length : newline).replace(/\r$/, '')
    const row: typeof rows[number] = { start, text: line, protected: false }
    rows.push(row)
    if (yaml) {
      row.protected = true
      if (start && /^(---|\.\.\.)[ \t]*$/.test(line)) yaml = false
    } else if (!fence && (html || /^\s*<(?:pre|code|script|style)(?:\s|>)/i.test(line))) {
      row.protected = true
      html = !/<\/(?:pre|code|script|style)>/i.test(line)
    } else {
      const marker = /^(?:[ \t]*>[ \t]?)*[ \t]*(?:(?:[-*+]|\d+[.)])[ \t]+)?(`{3,}|~{3,})(.*)$/.exec(line)
      row.protected = !!fence || !!marker || /^(?: {4}|\t| {0,3}>)/.test(line)
      if (marker && !fence) fence = marker[1]
      else if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = ''
      if (!row.protected) {
        const h = /^ {0,3}(#{1,6})[ \t]+(.+)$/.exec(line)
        if (h) row.heading = { level: h[1].length, title: h[2].replace(/\s+#+\s*$/, '').trim() }
      }
    }
    start = newline < 0 ? text.length : newline + 1
  }
  return { rows, unclosed: !!fence || yaml || html }
}
