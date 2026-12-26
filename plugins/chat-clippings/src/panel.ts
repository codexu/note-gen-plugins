import type { PluginContext, PluginUiDocument } from '@notegen/plugin-api'
import { iconSubmit } from '../../../shared/icon-actions'
import type { Collection } from './clippings'

export function timestamp(time: number) {
  const d = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-') + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

export function panel(ctx: PluginContext, data: Collection, query: string): PluginUiDocument {
  const t = ctx.i18n.t
  const cmd = (name: string) => ctx.plugin.id + '.' + name
  const items = data.items.flatMap((entry, index) => {
    if (!entry.text.toLowerCase().includes(query.toLowerCase())) return []
    return [{
      id: String(index), label: t(entry.role === 'user' ? 'you' : 'assistant'),
      metadata: timestamp(entry.saved), description: Array.from(entry.text.trim()).slice(0, 240).join(''),
    }]
  })
  return { blocks: [
    { type: 'form', id: 'filter', resetKey: String(data.next) + ':' + query.slice(0, 80),
      fields: [{ type: 'search', id: 'query', label: t('filter'), value: query, maxLength: 200 }],
      ...iconSubmit(cmd, { id: 'search', icon: 'search', label: t('search') }) },
    { type: 'text', text: t('name') + ' · ' + items.length + '/' + data.items.length, tone: 'muted' },
    { type: 'item-list', id: 'clippings', generation: String(data.next),
      label: t('name') + ' · ' + items.length + '/' + data.items.length, items, descriptionLines: 3,
      emptyText: t(query ? 'none' : 'empty'), openCommand: cmd('read'),
      actions: [{ id: 'remove', icon: 'trash-2', label: t('remove'), command: cmd('remove') }] },
    { type: 'toolbar', id: 'manage', label: t('name'), actions: [
      ...(query ? [{ id: 'reset', icon: 'rotate-ccw', iconOnly: true, label: t('reset'), command: cmd('search'), argument: { reset: true } }] : []),
      { id: 'clear', icon: 'trash-2', iconOnly: true, label: t('clear'), variant: 'destructive', disabled: !data.items.length,
        command: cmd('clear'), argument: { generation: String(data.next) } },
    ] },
    { type: 'text', tone: 'muted', text: t('retention') },
  ] }
}
