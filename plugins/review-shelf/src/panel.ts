import type { ListNotesResult, PluginContext, PluginUiAction, PluginUiBlock, PluginUiDocument } from '@notegen/plugin-api'
import { day, inFolder, type Book, type Shelf } from './schedule'

function noteDetails(path: string) {
  const index = path.lastIndexOf('/')
  const filename = path.slice(index + 1)
  const title = filename.replace(/\.(md|markdown)$/i, '').trim() || filename
  return { label: title.slice(0, 180), directory: index < 0 ? '' : path.slice(0, index).slice(-300) }
}

export function panel(ctx: PluginContext, shelf: Shelf, folder: string, generation: string, page?: ListNotesResult): PluginUiDocument {
  const t = ctx.i18n.t
  const cmd = (name: string) => ctx.plugin.id + '.' + name
  const blocks: PluginUiBlock[] = []
  const action = (name: string, label: string, icon: string): PluginUiAction => ({
    id: name, command: cmd(name), label: t(label), icon, iconOnly: true, argument: { generation },
  })

  if (page) {
    const tracked = new Set(shelf.books.map(book => book.id))
    blocks.push({ type: 'toolbar', id: 'navigation', label: t('browse'), actions: [
      action('open', 'back', 'arrow-left'),
      ...(page.nextCursor ? [action('next', 'next', 'arrow-right')] : []),
    ] })
    if (page.entries.some(note => !note.stableId)) blocks.push({ type: 'text', tone: 'warning', text: t('unidentified') })
    blocks.push({ type: 'section', id: 'picker', title: t('browse'), blocks: [{
      type: 'item-list', id: 'browse', generation, label: t('browse'), emptyText: t('noNotes'),
      items: page.entries.flatMap(entry => {
        if (!entry.stableId || tracked.has(entry.stableId)) return []
        const { label, directory } = noteDetails(entry.path)
        return [{ id: entry.stableId, label, icon: 'file-text', metadata: directory || t('root') }]
      }),
      openCommand: cmd('add'), compact: true,
      actions: [{ id: 'add', label: t('add'), icon: 'plus', iconOnly: true, command: cmd('add') }],
    }] })
    return { blocks }
  }

  const continuing = shelf.folder === folder && shelf.cursor !== ''
  blocks.push({ type: 'toolbar', id: 'shelf', label: t('name'), actions: [
    action('browse', 'browse', 'plus'),
    ...(shelf.books.length && !continuing ? [action('scan', 'check', 'refresh-cw')] : []),
  ] })
  if (!shelf.books.length) {
    blocks.push({ type: 'empty', icon: 'library', title: t('empty'), description: t('remind') })
    return { blocks }
  }

  const today = day()
  const tomorrow = day(1)
  const groups: Record<'due' | 'upcoming' | 'missing', Book[]> = { due: [], upcoming: [], missing: [] }
  let done = 0
  for (const book of shelf.books) {
    const group = !inFolder(folder, book.path) ? 'missing' : book.due <= today ? 'due' : 'upcoming'
    groups[group].push(book)
    if (group === 'upcoming' && book.last === today) done++
  }
  const total = done + groups.due.length
  if (total) {
    blocks.push({ type: 'progress', label: t('daily', { done, total }), value: Math.round(100 * done / total) })
  } else if (groups.upcoming.length) {
    blocks.push({ type: 'text', text: t('caughtUp'), tone: 'muted' })
  }
  if (continuing) {
    blocks.push({ type: 'toolbar', id: 'continue', label: t('check'), actions: [
      { ...action('scan', 'more', 'refresh-cw'), variant: 'outline' },
    ] })
  }

  for (const section of ['due', 'upcoming', 'missing'] as const) {
    const rows = groups[section].sort((a, b) => a.due.localeCompare(b.due) || a.path.localeCompare(b.path))
    if (!rows.length) continue
    const missing = section === 'missing'
    const actions: PluginUiAction[] = []
    if (!missing) actions.push({
      id: 'review', icon: 'check', iconOnly: true, command: cmd('review'), label: t('review'),
    })
    actions.push({ id: 'remove', icon: 'minus', command: cmd('remove'), label: t('remove') })
    blocks.push({
      type: 'section', id: section + '-section', title: t(section), collapsible: true,
      blocks: [{
        type: 'item-list', id: section, generation, label: t(section), compact: true,
        emptyText: '', ...(missing ? {} : { openCommand: cmd('visit') }), actions,
        items: rows.map(book => {
          if (missing) return {
            id: book.id, label: t('unknown') + ' · ' + book.id.slice(-6), icon: 'file-question', metadata: t('retry'),
          }
          const { label, directory } = noteDetails(book.path)
          const when = book.due === today ? t('today') : book.due === tomorrow ? t('tomorrow')
            : book.due < today ? t('overdue', { date: book.due }) : book.due
          return {
            id: book.id, label, icon: section === 'due' ? 'book-open' : 'calendar-days',
            metadata: [when, directory].filter(Boolean).join(' · '),
          }
        }),
      }],
    })
  }
  return { blocks }
}
