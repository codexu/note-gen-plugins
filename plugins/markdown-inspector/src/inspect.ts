import type { EditorRangeEdit } from '@notegen/plugin-api'
import { markdownLines } from '../../../shared/markdown-lines'
import type { Kit } from '../../../shared/note-tools'

export type Issue = { line: number; from: number; text: string; label: string; edit?: EditorRangeEdit }

export function inspect(source: string, t: Kit['t']) {
  const { rows, unclosed } = markdownLines(source)
  const eol = source.includes('\r\n') ? '\r\n' : '\n'
  const issues: Issue[] = []
  let level = 0
  let bullet = ''
  for (const [index, row] of rows.entries()) {
    if (issues.length >= 500) return { issues, limited: true }
    const { start, text, heading } = row
    if (row.protected) { bullet = ''; continue }
    const prev = rows[index - 1]
    const next = rows[index + 1]
    const reasons: string[] = []
    const warning = (label: string) => issues.push({ line: index + 1, from: start, text, label })
    if (heading) {
      if (level && heading.level > level + 1) warning(t('标题层级跳跃', 'Skipped heading level') + ' · H' + level + ' → H' + heading.level)
      level = heading.level
    }
    if (text.length > 4096) { warning(t('长行请手动检查', 'Review long line manually')); continue }
    let replacement = text
    let end = start + text.length
    const marker = /^([-*+])[ \t]+(?=\S)/.exec(text)
    if (marker && !/^([-*])(?:[ \t]*\1){2,}[ \t]*$/.test(text)) {
      if (bullet && bullet !== marker[1]) {
        reasons.push(t('统一列表符号', 'Use consistent list markers'))
        replacement = bullet + text.slice(1)
      } else bullet = marker[1]
    } else bullet = ''
    if (!text.trim()) {
      if (prev && !prev.protected && !prev.text.trim()) {
        reasons.push(t('多余空行', 'Repeated blank line'))
        replacement = ''
        end = next?.start ?? source.length
      } else if (text) {
        reasons.push(t('空行含空格', 'Whitespace on blank line'))
        replacement = ''
      }
    } else {
      const trailing = /[ \t]+$/.exec(text)?.[0]
      // Two or more literal spaces before a newline encode a Markdown hard break.
      if (trailing && !trailing.endsWith('  ') && !text.trimEnd().endsWith('\\')) {
        reasons.push(t('行尾空白', 'Trailing whitespace'))
        replacement = replacement.trimEnd()
      }
      if (heading && prev && !prev.protected && prev.text.trim()) {
        reasons.push(t('标题前缺少空行', 'Missing blank line above heading'))
        replacement = eol + replacement
      }
      if (heading && next && !next.protected && !next.heading && next.text.trim()) {
        reasons.push(t('标题后缺少空行', 'Missing blank line below heading'))
        replacement += eol
      }
      if (!next && !source.endsWith('\n')) {
        reasons.push(t('文件末尾缺少换行', 'Missing final newline'))
        replacement += eol
      }
    }
    if (reasons.length) issues.push({ line: index + 1, from: start, text, label: reasons.join(' · '),
      edit: { from: start, to: end, text: replacement } })
  }
  if (unclosed) issues.push({ line: rows.length, from: rows[rows.length - 1]?.start ?? 0, text: '', label: t('检查未闭合的 YAML 或代码块', 'Check unclosed YAML or code fence') })
  return { issues, limited: false }
}
