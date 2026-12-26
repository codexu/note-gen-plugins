import type { PluginActivate } from '@notegen/plugin-api'
import { record, string } from '../../../shared/workbench'
import { definitions } from './search'

export const activate: PluginActivate = async ctx => {
  const command = ctx.plugin.id + '.lookup'
  const folder = () => string(ctx.settings.get(ctx.plugin.id + '.folder')).trim() || '.'
  const workspace = await ctx.workspace.getCurrent()
  let serial = 0
  ctx.settings.onDidChange(() => { serial++ })
  ctx.workspace.onDidChange(event => { if (event.current.id !== workspace.id) serial++ })
  ctx.commands.handle(command, async argument => {
    const input = record(argument)
    const term = string(input.query).trim()
    if (!term || term.length > 500) {
      await ctx.ui.showNotice(ctx.i18n.t(term ? 'long' : 'hint'))
      return []
    }
    const request = ++serial
    const scope = folder()
    const limit = typeof input.limit === 'number' ? Math.min(10, input.limit) : 10
    const maxChars = typeof input.maxChars === 'number' ? Math.min(500, input.maxChars) : 500
    if (limit < 1 || maxChars < 1 || (await ctx.workspace.getCurrent()).id !== workspace.id) return []
    const result = await ctx.notes.search({ query: term, folder: scope, limit: 100 }).catch(async error => {
      if (request !== serial || ctx.signal.aborted) return null
      if (['NotFound', 'PermissionDenied'].includes(string(record(error).code))) {
        await ctx.ui.showNotice(ctx.i18n.t('folderError'))
        return null
      }
      throw error
    })
    if (!result) return []
    ctx.signal.throwIfAborted()
    if ((await ctx.workspace.getCurrent()).id !== workspace.id || scope !== folder() || request !== serial) return []
    const rows = definitions(result, term, limit, maxChars, request)
    if (!rows.length || result.truncated) {
      await ctx.ui.showNotice(ctx.i18n.t(result.truncated ? 'truncated' : 'empty'))
    }
    return request === serial ? rows : []
  })
  await ctx.chat.registerContextProvider({ command })
}
