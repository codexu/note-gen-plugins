import type { PluginContext, PluginMessageText } from '@notegen/plugin-api'
import { record, string } from '../../../shared/workbench'

export class RelayError extends Error {
  constructor(readonly key: string) { super(key) }
}

// The guest VM has no browser URL API. Accept a narrow canonical subset;
// the host independently enforces the actual HTTPS origin and address.
export function serviceOrigin(ctx: PluginContext) {
  const value = string(ctx.settings.get(ctx.plugin.id + '.origin')).trim().toLowerCase().replace(/\/$/, '')
  const match = /^https:\/\/([a-z0-9.-]+)(?::([1-9]\d{0,4}))?$/.exec(value)
  if (!match || Number(match[2]) > 65535) throw new RelayError('badOrigin')
  const labels = match[1].split('.')
  if (labels.length < 2 || labels.some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
    || !/^[a-z]{2,63}$/.test(labels[labels.length - 1]) || /\.(local|localhost)$/.test(match[1])) {
    throw new RelayError('badOrigin')
  }
  return value.replace(/:443$/, '')
}

type Mapping = { origin: string; local: string; remote: string }
const key = 'relay-v1'

// An opaque document name, never a credential. Access control belongs to
// the service. No token, chat text or conversation title is persisted.
export async function destination(ctx: PluginContext, origin: string, message: PluginMessageText) {
  const raw = await ctx.storage.workspace.get(key) ?? []
  if (!Array.isArray(raw) || raw.length > 1000) throw new RelayError('history')
  const mappings: Mapping[] = raw.map((item: unknown) => {
    const { origin, local, remote } = record(item)
    if (typeof origin !== 'string' || typeof local !== 'string' || typeof remote !== 'string'
      || !/^[a-f0-9]{32}$/.test(remote)) throw new RelayError('history')
    return { origin, local, remote }
  })
  const local = message.role + ':' + message.id
  const existing = mappings.find(row => row.origin === origin && row.local === local)
  if (existing) return { remote: existing.remote, repeat: true, persist: async () => {} }
  if (mappings.length >= 1000) throw new RelayError('full')
  const remote = Array.from({ length: 4 }, () => Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0')).join('')
  if (mappings.some(row => row.remote === remote)) throw new RelayError('failed')
  return { remote, repeat: false, persist: () => ctx.storage.workspace.set(key, [...mappings, { origin, local, remote }]) }
}

export type Target = {
  kind: 'local' | 'mem0' | 'supermemory' | 'custom'
  origin: string
  namespace: string
  name: string
}

export function targetOf(ctx: PluginContext, fallback: string): Target {
  const setting = (key: string) => string(ctx.settings.get(ctx.plugin.id + '.' + key)).trim()
  const kind = setting('provider') || 'local'
  if (kind === 'local') return { kind, origin: '', namespace: '', name: ctx.i18n.t('local') }
  if (kind === 'custom') {
    const origin = serviceOrigin(ctx)
    return { kind, origin, namespace: '', name: origin }
  }
  if (kind !== 'mem0' && kind !== 'supermemory') throw new RelayError('changed')
  const namespace = setting('namespace') || fallback
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(namespace)) throw new RelayError('namespaceError')
  return kind === 'mem0'
    ? { kind, namespace, origin: 'https://api.mem0.ai', name: 'Mem0' }
    : { kind, namespace, origin: 'https://api.supermemory.ai', name: 'Supermemory' }
}

async function request(ctx: PluginContext, target: Target, path: string, body: object, saving = false) {
  if (target.kind === 'local') throw new RelayError('changed')
  const response = await ctx.network.fetch({
    url: target.origin + path, method: saving && target.kind === 'custom' ? 'PUT' : 'POST',
    credential: 'memory', credentialScheme: target.kind === 'mem0' ? 'Token' : 'Bearer',
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), timeoutMs: 20_000,
  })
  if ([401, 403].includes(response.status)) throw new RelayError('key')
  if (response.status === 429) throw new RelayError('limited')
  if (saving ? ![200, 201, 202, 204].includes(response.status) : response.status !== 200) throw new RelayError('failed')
  if (saving && target.kind !== 'custom') {
    const receipt = record(parseBody(response.body))
    const status = string(receipt.status).toUpperCase()
    if (receipt.error || status === 'FAILED' || status === 'ERROR') throw new RelayError('failed')
    const accepted = target.kind === 'supermemory'
      ? Boolean(string(receipt.id))
      : status === 'SUCCEEDED' || status === 'PENDING' || (Array.isArray(receipt.results) && receipt.results.length > 0)
    if (!accepted) {
      throw new RelayError('invalid')
    }
  }
  return response.body
}

function parseBody(raw: string): unknown {
  if (raw.length > 128_000) throw new RelayError('invalid')
  try { return JSON.parse(raw) } catch { throw new RelayError('invalid') }
}

export async function saveCloud(ctx: PluginContext, target: Target, message: PluginMessageText, remote?: string) {
  if (target.kind !== 'mem0' && !remote) throw new RelayError('history')
  switch (target.kind) {
    case 'mem0':
      return request(ctx, target, '/v3/memories/add/', {
        user_id: target.namespace, infer: false,
        messages: [{ role: message.role === 'user' ? 'user' : 'assistant', content: message.text }],
      }, true)
    case 'supermemory':
      // Prefix literal content so a message consisting of a URL is not a request to ingest that page.
      return request(ctx, target, '/ns/' + target.namespace + '/document', {
        id: remote, content: 'NoteGen\n' + message.text, taskType: 'superrag',
      }, true)
    case 'custom':
      return request(ctx, target, '/memories/' + remote, { text: message.text }, true)
    default: throw new RelayError('changed')
  }
}

export async function searchCloud(ctx: PluginContext, target: Target, query: string, limit: number) {
  const raw = target.kind === 'mem0'
    ? await request(ctx, target, '/v3/memories/search/', { query, filters: { user_id: target.namespace }, top_k: limit })
    : target.kind === 'supermemory'
      ? await request(ctx, target, '/ns/' + target.namespace + '/search', { query, limit, searchMode: 'chunks' })
      : await request(ctx, target, '/search', { query, limit })
  const data = parseBody(raw)
  if (target.kind === 'custom') return data
  const results = record(data).results
  if (!Array.isArray(results)) throw new RelayError('invalid')
  return results.map(value => {
    const row = record(value)
    if (target.kind === 'mem0' && row.user_id != null && row.user_id !== target.namespace) throw new RelayError('invalid')
    return { id: row.id, text: target.kind === 'mem0' ? row.memory : string(row.chunk ?? row.memory).replace(/^NoteGen\r?\n/, '') }
  })
}

function excerptOf(text: string, query: string, limit: number) {
  if (text.length <= limit) return text
  if (limit < 4) return '…'
  const at = text.toLowerCase().indexOf(query.toLowerCase())
  const start = Math.min(text.length - limit + 1, Math.max(0, at - Math.floor(limit / 4)))
  const end = start + limit - (start ? 1 : 0)
  const slice = text.slice(start, end < text.length ? end - 1 : end)
    .replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g, '')
  return (start ? '…' : '') + slice + (end < text.length ? '…' : '')
}

export function citations(target: Target, results: unknown, limit: number, maxChars: number, sequence: number, query: string) {
  if (!Array.isArray(results) || results.length > limit) throw new RelayError('invalid')
  const ids = new Set<string>()
  return results.map((item: unknown, i: number) => {
    const row = record(item)
    const id = string(row.id).trim()
    const text = string(row.text).trim()
    const title = target.kind === 'custom' ? string(row.title).trim() : excerptOf(text.replace(/\s+/g, ' '), query, 48)
    const source = target.kind === 'custom' ? string(row.source).trim() : target.name
    if (!id || ids.has(id) || !title || title.length > 180 || source.length > 300 || !text) throw new RelayError('invalid')
    ids.add(id)
    const excerpt = excerptOf(text, query, maxChars)
    return { id: sequence + '-' + i, title, source, text: excerpt }
  })
}
