import { PluginError, type PluginContext, type NoteEntry } from '@notegen/plugin-api'
import { record, string } from '../../../shared/workbench'

export type Book = { id: string; path: string; due: string; level: number; last: string; seen: number }
export type Shelf = { books: Book[]; folder: string; cursor: string; scan: number; revision: number }
const key = 'shelf-v1'
const intervals = [1, 3, 7, 14]

export function day(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const two = (n: number) => String(n).padStart(2, '0')
  return [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join('-')
}

export function reviewed(book: Book) {
  if (book.last === day()) return false
  book.last = day()
  book.due = day(intervals[book.level])
  book.level = Math.min(intervals.length - 1, book.level + 1)
  return true
}

export function folderOf(ctx: PluginContext) {
  return string(ctx.settings.get(ctx.plugin.id + '.folder')).trim().replace(/\\/g, '/').replace(/\/+$/, '') || '.'
}

export function inFolder(folder: string, path: string) {
  return !!path && (folder === '.' || path.startsWith(folder + '/'))
}

export async function load(ctx: PluginContext): Promise<Shelf> {
  const raw = await ctx.storage.workspace.get(key)
  if (raw === undefined) return { books: [], folder: '', cursor: '', scan: 0, revision: 0 }
  const data = record(raw)
  const invalid = () => new Error(ctx.i18n.t('invalid'))
  const { books, folder, cursor, scan, revision } = data
  if (!Array.isArray(books) || books.length > 100 || typeof folder !== 'string' || typeof cursor !== 'string'
    || typeof scan !== 'number' || !Number.isSafeInteger(scan) || typeof revision !== 'number' || !Number.isSafeInteger(revision)) throw invalid()
  const items = books.map((value: unknown): Book => {
    const { id, path, due, level, last, seen } = record(value)
    if (typeof id !== 'string' || !id || typeof path !== 'string' || typeof due !== 'string' || typeof last !== 'string'
      || typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level >= intervals.length
      || typeof seen !== 'number') throw invalid()
    return { id, path, due, level, last, seen }
  })
  if (new Set(items.map(item => item.id)).size !== items.length) throw invalid()
  return { books: items, folder, cursor, scan, revision }
}

export async function save(ctx: PluginContext, shelf: Shelf, guard: () => Promise<void>) {
  await guard()
  shelf.revision++
  await ctx.storage.workspace.set(key, shelf)
}

export async function page(ctx: PluginContext, folder: string, cursor = '') {
  return ctx.notes.list({ folder, recursive: true, limit: 50, ...(cursor ? { cursor } : {}) })
}

// Keep the cursor and seen markers in one atomic workspace value. If the process
// stops before returning the task result, the next run resumes the committed page.
export async function scanPage(ctx: PluginContext, shelf: Shelf, folder: string, guard: () => Promise<void>) {
  const cursor = folder === shelf.folder ? shelf.cursor : ''
  const result = await page(ctx, folder, cursor).catch(error => {
    if (cursor && ['StaleRevision', 'InvalidPath'].includes(string(record(error).code))) {
      shelf.cursor = ''
      return page(ctx, folder)
    }
    throw error
  })
  if (!cursor || !shelf.cursor) shelf.scan++
  shelf.folder = folder
  if (result.truncated && (!result.nextCursor || result.nextCursor === cursor)) {
    throw new PluginError('StaleRevision', ctx.i18n.t('retry'))
  }
  const tracked = new Map(shelf.books.map(book => [book.id, book]))
  for (const note of result.entries) {
    const book = note.stableId && tracked.get(note.stableId)
    if (!book) continue
    book.seen = shelf.scan
    book.path = note.path
  }
  shelf.cursor = result.nextCursor ?? ''
  if (!shelf.cursor) {
    for (const book of shelf.books) if (book.seen !== shelf.scan) book.path = ''
  }
  await save(ctx, shelf, guard)
  return shelf.cursor !== ''
}

// Recheck the parent directory before acting on an old row. Opening a file by
// path alone could otherwise target a replacement after a delete and recreate.
export async function verify(ctx: PluginContext, folder: string, note: Pick<NoteEntry, 'path' | 'stableId'>) {
  const stale = () => new PluginError('StaleRevision', ctx.i18n.t('stale'))
  if (!note.stableId || !inFolder(folder, note.path)) throw stale()
  const parent = note.path.includes('/') ? note.path.slice(0, note.path.lastIndexOf('/')) : '.'
  let cursor = ''
  for (let index = 0; index < 20; index++) {
    const result = await ctx.notes.list({ folder: parent, recursive: false, limit: 500, ...(cursor ? { cursor } : {}) })
    const current = result.entries.find(entry => entry.path === note.path)
    if (current?.stableId === note.stableId) return
    if (current || !result.nextCursor) break
    cursor = result.nextCursor
  }
  throw stale()
}
