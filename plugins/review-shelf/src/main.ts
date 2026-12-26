import { PluginError, registerWorkspaceView, type ListNotesResult, type PluginActivate, type PluginCommandResult } from '@notegen/plugin-api'
import { record, string } from '../../../shared/workbench'
import { day, folderOf, load, page, reviewed, save, scanPage, verify } from './schedule'
import { panel } from './panel'

export const activate: PluginActivate = async ctx => {
  const cmd = (name: string) => ctx.plugin.id + '.' + name
  const t = ctx.i18n.t
  const workspace = await ctx.workspace.getCurrent()
  let busy = false
  let revision = 0
  let browser: ListNotesResult | undefined
  const guardFor = (folder: string) => async () => {
    ctx.signal.throwIfAborted()
    const [list, open, current] = await Promise.all([
      ctx.permissions.query('notes.list', folder), ctx.permissions.query('notes.open', folder), ctx.workspace.getCurrent(),
    ])
    if (current.id !== workspace.id || folderOf(ctx) !== folder) throw new PluginError('WorkspaceChanged', t('retry'))
    if (!list.granted || !open.granted) throw new PluginError('PermissionDenied', t('grant'))
  }
  const generation = (version: number) => revision + ':' + version
  const view = registerWorkspaceView(ctx, {
    id: cmd('view'),
    render: async () => {
      const folder = folderOf(ctx)
      try {
        const shelf = await load(ctx)
        await guardFor(folder)()
        return panel(ctx, shelf, folder, generation(shelf.revision), browser)
      } catch (error) {
        return { blocks: [{ type: 'text', tone: 'warning', text: t(record(error).code === 'PermissionDenied' ? 'grant' : 'invalid') }] }
      }
    },
  })
  const reset = () => { revision++; browser = undefined; void view.refresh() }
  ctx.settings.onDidChange(reset)
  ctx.workspace.onDidChange(event => { if (event.current.id !== workspace.id) reset() })

  // Background tasks cannot call the UI. The next visible render loads the
  // committed progress. Serialize interactive edits with scheduled scans.
  ctx.commands.handle(cmd('scheduled'), async (arg): Promise<PluginCommandResult> => {
    if (!string(record(arg).runId)) return
    if (busy) return { retryAfterMs: 60_000, pending: 1 }
    busy = true
    try {
      const folder = folderOf(ctx)
      const guard = guardFor(folder)
      await guard()
      const shelf = await load(ctx)
      if (!shelf.books.length) return { pending: 0 }
      const checkpoint = record(record(arg).checkpoint)
      // A newer manual scan wins over a stale scheduled checkpoint.
      if (typeof checkpoint.revision === 'number' && checkpoint.revision > shelf.revision) {
        return { pause: true, pending: 1 }
      }
      const more = await scanPage(ctx, shelf, folder, guard)
      return { pending: more ? 1 : 0, checkpoint: more ? { scan: shelf.scan, revision: shelf.revision } : null }
    } finally { busy = false }
  })

  for (const name of ['open', 'browse', 'next', 'add', 'scan', 'visit', 'review', 'remove']) {
    ctx.commands.handle(cmd(name), async arg => {
      if (busy) return ctx.ui.showNotice(t('busy'))
      busy = true
      try {
        const input = record(arg)
        const folder = folderOf(ctx)
        const guard = guardFor(folder)
        await guard()
        const shelf = await load(ctx)
        if (input.generation !== undefined && input.generation !== generation(shelf.revision)) {
          await ctx.ui.showNotice(t('retry'))
          return
        }
        if (name === 'open') {
          browser = undefined
          await ctx.ui.views.open(cmd('view'))
        } else if (name === 'browse' || name === 'next') {
          if (name === 'next' && !browser?.nextCursor) return
          const next = await page(ctx, folder, name === 'next' ? browser?.nextCursor : '')
          await guard()
          browser = next
          await ctx.ui.views.open(cmd('view'))
        } else if (name === 'scan') {
          browser = undefined
          const more = await scanPage(ctx, shelf, folder, guard)
          await ctx.ui.showNotice(t(more ? 'progress' : 'complete'))
        } else {
          if (!input.itemId || input.generation !== generation(shelf.revision)) return
          const id = string(input.itemId)
          const book = shelf.books.find(entry => entry.id === id)
          if (name === 'add') {
            const note = browser?.entries.find(entry => entry.stableId === id)
            if (book || !note) return
            if (shelf.books.length >= 100) return ctx.ui.showNotice(t('limit'))
            await verify(ctx, folder, note)
            shelf.books.push({ id, path: note.path, due: day(), level: 0, last: '', seen: shelf.scan })
          } else if (book) {
            if (name === 'remove') {
              if (await ctx.ui.prompt({ type: 'confirm', title: t('confirm') }) !== true) return
              shelf.books = shelf.books.filter(entry => entry.id !== id)
              if (!shelf.books.length) shelf.cursor = ''
            } else {
              await verify(ctx, folder, { path: book.path, stableId: id })
              await guard()
              if (name === 'visit') {
                const result = await ctx.notes.openOrCreate({ path: book.path, workspaceId: workspace.id,
                  initialContent: '', conflict: 'open-existing', create: false, open: true,
                  idempotencyKey: 'review:' + id + ':' + Date.now() })
                if (!result.opened || result.stableId !== id) await ctx.ui.showNotice(t('stale'))
                return
              }
              if (!reviewed(book)) return ctx.ui.showNotice(t('later'))
            }
          } else return
          await save(ctx, shelf, guard)
        }
      } catch (error) {
        browser = undefined
        const code = record(error).code
        await ctx.ui.showNotice(t(code === 'PermissionDenied' ? 'grant' : code === 'StaleRevision' ? 'stale' : 'retry'))
      } finally {
        busy = false
        revision++
        await view.refresh()
      }
    })
  }
  await ctx.tasks.register({ command: cmd('scheduled'), intervalMinutes: 30 })
}
