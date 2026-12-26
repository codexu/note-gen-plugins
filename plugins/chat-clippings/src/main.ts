import { PluginError, registerWorkspaceView, type PluginActivate, type PluginCommandArgument } from '@notegen/plugin-api'
import { record, string, values } from '../../../shared/workbench'
import { readCollection, saveCollection } from './clippings'
import { panel, timestamp } from './panel'

export const activate: PluginActivate = async ctx => {
  const cmd = (name: string) => ctx.plugin.id + '.' + name
  const t = ctx.i18n.t
  const workspace = await ctx.workspace.getCurrent()
  const guard = async () => {
    ctx.signal.throwIfAborted()
    if ((await ctx.workspace.getCurrent()).id !== workspace.id) throw new PluginError('WorkspaceChanged', t('failed'))
  }
  let query = ''
  let busy = false
  const view = registerWorkspaceView(ctx, {
    id: cmd('view'),
    render: async ({ workspace: current }) => {
      if (current.id !== workspace.id) return { blocks: [] }
      const data = await readCollection(ctx)
      await guard()
      return panel(ctx, data, query)
    },
    onError: () => { void ctx.ui.showNotice(t('invalid')).catch(() => {}) },
  })
  const confirm = async (title: string) => await ctx.ui.prompt({ type: 'confirm', title: t(title) }) === true
  function handle(name: string, run: (arg: PluginCommandArgument) => Promise<void>) {
    ctx.commands.handle(cmd(name), async arg => {
      if (busy) throw new PluginError('Conflict', t('busy'))
      busy = true
      try {
        await guard()
        await run(arg)
      } catch (error) {
        if (error instanceof Error && [t('full'), t('invalid')].includes(error.message)) {
          await ctx.ui.showNotice(error.message)
        }
        throw error
      } finally { busy = false }
    })
  }
  handle('open', async () => { await ctx.ui.views.open(cmd('view')); await view.refresh() })
  handle('clip', async arg => {
    const token = string(record(arg).token)
    if (!token) return ctx.ui.showNotice(t('hint'))
    const message = await ctx.chat.readMessage({ token })
    const data = await readCollection(ctx)
    const previous = data.items.filter(item => item.id === message.id && item.role === message.role)
    if (previous.some(item => item.text === message.text)) return ctx.ui.showNotice(t('duplicate'))
    if (data.next === 1 && await ctx.ui.prompt({ type: 'confirm', title: t('confirm'), description: t('retention') }) !== true) {
      throw new PluginError('Cancelled', t('cancelled'))
    }
    if (previous.length && !await confirm('changed')) throw new PluginError('Cancelled', t('cancelled'))
    await guard()
    data.items.unshift({ id: message.id, role: message.role, text: message.text, saved: Date.now() })
    await saveCollection(ctx, data)
    await guard()
    await view.refresh()
    await ctx.ui.showNotice(t('saved'))
  })
  handle('search', async arg => {
    query = record(arg).reset ? '' : string(values(arg).query).trim().slice(0, 200)
    await view.refresh()
  })
  for (const name of ['read', 'remove', 'clear']) handle(name, async arg => {
    const data = await readCollection(ctx)
    const input = record(arg)
    if (input.generation !== String(data.next)) return view.refresh()
    if (name === 'clear') {
      if (!await confirm('confirmClear')) return
      data.items = []
      query = ''
    } else {
      const index = Number(string(input.itemId))
      if (String(index) !== input.itemId || !Number.isSafeInteger(index)) return
      const item = data.items[index]
      if (!item) return
      if (name === 'read') {
        await ctx.ui.openDialog({ title: t(item.role === 'user' ? 'you' : 'assistant'),
          description: timestamp(item.saved), content: { blocks: [{ type: 'text', text: item.text }] } })
        return
      }
      if (!await confirm('confirmRemove')) return
      data.items.splice(index, 1)
    }
    await guard()
    await saveCollection(ctx, data)
    await view.refresh()
  })
  await ctx.chat.registerMessageAction({ command: cmd('clip') })
}
