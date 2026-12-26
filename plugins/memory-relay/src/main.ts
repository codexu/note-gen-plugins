import { PluginError, type PluginActivate } from '@notegen/plugin-api'
import { record, string } from '../../../shared/workbench'
import { citations, destination, RelayError, saveCloud, searchCloud, targetOf } from './service'
import { clearLocal, saveLocal, searchLocal } from './local'

export const activate: PluginActivate = async ctx => {
  const cmd = (name: string) => ctx.plugin.id + '.' + name
  const t = ctx.i18n.t
  const workspace = await ctx.workspace.getCurrent()
  let epoch = 0
  let searching = 0
  let saving = false
  ctx.workspace.onDidChange(event => { if (event.previous && event.previous.id !== event.current.id) epoch++ })
  ctx.settings.onDidChange(() => { epoch++ })

  // Never forward a workspace path or the host's workspace ID to a cloud service.
  let scopePromise: Promise<string> | undefined
  async function cloudScope() {
    const key = 'cloud-scope-v1'
    const saved = await ctx.storage.workspace.get(key)
    if (saved !== undefined) return string(saved)
    const generated = 'notegen_' + Array.from({ length: 4 }, () =>
      Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0')).join('')
    await ctx.storage.workspace.set(key, generated)
    return generated
  }

  async function service(configure = false) {
    const version = epoch
    const mode = ctx.settings.get(cmd('provider'))
    if (mode === 'mem0' && !ctx.plugin.capabilities?.includes('credential-token')) throw new RelayError('upgrade')
    const needsScope = (mode === 'mem0' || mode === 'supermemory') && !string(ctx.settings.get(cmd('namespace'))).trim()
    const fallback = needsScope ? await (scopePromise ??= cloudScope().catch(error => {
      scopePromise = undefined
      throw error
    })) : ''
    if (version !== epoch) throw new RelayError('changed')
    const target = targetOf(ctx, fallback)
    const ref = { alias: 'memory', origin: target.origin }
    const guard = async () => {
      ctx.signal.throwIfAborted()
      const current = await ctx.workspace.getCurrent()
      if (version !== epoch || workspace.id !== current.id) throw new RelayError('changed')
      if (target.kind !== 'local') {
        const [network, credential] = await Promise.all([
          ctx.permissions.query('network.fetch', target.origin), ctx.permissions.query('credentials.use'),
        ])
        if (!network.granted || !credential.granted) throw new RelayError('grant')
      }
      if (version !== epoch || JSON.stringify(targetOf(ctx, fallback)) !== JSON.stringify(target)) throw new RelayError('changed')
    }
    await guard()
    if (target.kind !== 'local' && !configure) {
      if (!await ctx.credentials.status(ref)) throw new RelayError('key')
      await guard()
    }
    return { target, ref, guard }
  }

  async function report(error: unknown): Promise<never> {
    const code = record(error).code
    if (code === 'Cancelled' || ctx.signal.aborted) throw new PluginError('Cancelled', t('cancel'))
    const message = t(error instanceof RelayError ? error.key : code === 'QuotaExceeded' ? 'quota' : 'failed')
    await ctx.ui.showNotice(message).catch(() => {})
    throw new PluginError('RuntimeFailure', message)
  }
  ctx.commands.handle(cmd('configure'), async () => {
    try {
      const { target, ref } = await service(true)
      if (target.kind === 'local') return ctx.ui.showNotice(t('localInfo'))
      await ctx.credentials.configure(ref)
    } catch (error) { return report(error) }
  })
  ctx.commands.handle(cmd('clearLocal'), async () => {
    if (saving) throw new PluginError('Conflict', t('busy'))
    saving = true
    try {
      const active = await ctx.workspace.getCurrent()
      if (active.id !== workspace.id) throw new RelayError('changed')
      if (await ctx.ui.prompt({ type: 'confirm', title: t('clearTitle'), description: t('clearDescription') }) !== true) return
      if ((await ctx.workspace.getCurrent()).id !== workspace.id) throw new RelayError('changed')
      searching++
      await clearLocal(ctx)
      await ctx.ui.showNotice(t('cleared'))
    } catch (error) { return report(error) }
    finally { saving = false }
  })
  ctx.commands.handle(cmd('save'), async argument => {
    const token = string(record(argument).token)
    if (!token) return ctx.ui.showNotice(t('hint'))
    if (saving) throw new PluginError('Conflict', t('busy'))
    saving = true
    try {
      const { target, guard } = await service()
      const message = await ctx.chat.readMessage({ token })
      if (target.kind === 'local') {
        await guard()
        await saveLocal(ctx, message)
        await guard()
        await ctx.ui.showNotice(t('localSaved'))
        return
      }
      const scope = target.namespace ? target.origin + ' · ' + target.namespace : target.origin
      const entry = target.kind === 'mem0' ? undefined : await destination(ctx, scope, message)
      await guard()
      const custom = target.kind === 'custom'
      const accepted = await ctx.ui.prompt({
        type: 'confirm', title: t('name'),
        description: t(custom && entry?.repeat ? 'update' : 'confirm', { origin: scope }) + '\n' +
          t(custom ? (entry?.repeat ? 'replace' : 'retention') : 'cloudRetention'),
      })
      if (accepted !== true) throw new PluginError('Cancelled', t('cancel'))
      await guard()
      await entry?.persist()
      await guard()
      await saveCloud(ctx, target, message, entry?.remote)
      await guard()
      await ctx.ui.showNotice(t('accepted', { name: target.name }))
    } catch (error) { return report(error) }
    finally { saving = false }
  })
  ctx.commands.handle(cmd('search'), async argument => {
    const input = record(argument)
    const query = string(input.query).trim()
    if (!query) { await ctx.ui.showNotice(t('hint')); return [] }
    const sequence = ++searching
    const limit = typeof input.limit === 'number' ? Math.min(10, Math.max(1, Math.floor(input.limit))) : 10
    const maxChars = typeof input.maxChars === 'number' ? Math.min(6000, Math.max(1, Math.floor(input.maxChars))) : 6000
    try {
      const { target, guard } = await service()
      if (sequence !== searching) return []
      const results = target.kind === 'local'
        ? await searchLocal(ctx, query, limit)
        : await searchCloud(ctx, target, query, limit)
      await guard()
      return sequence === searching ? citations(target, results, limit, maxChars, sequence, query) : []
    } catch (error) {
      if (sequence !== searching) return []
      return report(error)
    }
  })
  await ctx.chat.registerMessageAction({ command: cmd('save') })
  await ctx.chat.registerContextProvider({ command: cmd('search') })
}
