import type { PluginContext, PluginMessageText } from '@notegen/plugin-api'
import { record } from '../../../shared/workbench'

export type Clipping = { id: number; role: PluginMessageText['role']; text: string; saved: number }
export type Collection = { next: number; items: Clipping[] }
const key = 'clippings-v1'

export async function readCollection(ctx: PluginContext): Promise<Collection> {
  const raw = await ctx.storage.workspace.get(key)
  if (raw === undefined) return { next: 1, items: [] }
  const data = record(raw)
  const invalid = () => new Error(ctx.i18n.t('invalid'))
  const next = data.next
  if (typeof next !== 'number' || !Number.isSafeInteger(next) || next < 1 ||
      !Array.isArray(data.items) || data.items.length > 50) throw invalid()
  const items = data.items.map((value: unknown): Clipping => {
    const { id, role, text, saved } = record(value)
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || (role !== 'user' && role !== 'system')
      || typeof text !== 'string' || !text.trim() || text.length > 20_000
      || typeof saved !== 'number' || !Number.isFinite(saved)) throw invalid()
    return { id, role, text, saved }
  })
  return { next, items }
}

export async function saveCollection(ctx: PluginContext, data: Collection) {
  if (data.items.length > 50 || data.items.reduce((sum, entry) => sum + entry.text.length, 0) > 50_000) {
    throw new Error(ctx.i18n.t('full'))
  }
  await ctx.storage.workspace.set(key, { next: data.next + 1, items: data.items })
}
