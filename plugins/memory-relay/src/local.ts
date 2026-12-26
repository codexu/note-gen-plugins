import type { PluginContext, PluginMessageText } from '@notegen/plugin-api'
import { RelayError } from './service'

// Fixed, offline feature hashing. Changing this representation requires reindexing.
function embedding(text: string) {
  const vector = Array<number>(2048).fill(0)
  const count = (token: string, weight: number) => {
    let hash = 2166136261
    for (let i = 0; i < token.length; i++) hash = Math.imul(hash ^ token.charCodeAt(i), 16777619)
    vector[hash & 2047] += hash < 0 ? -weight : weight
  }
  const words = text.toLowerCase().match(/[a-z0-9]+|[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]+|[^\s\x00-\x7f]+/gu) ?? []
  for (const word of words) {
    if (/^[a-z0-9]+$/.test(word)) count(word, 3)
    const chars = Array.from(word)
    for (let i = 0; i < chars.length; i++) {
      count(chars[i], 1)
      if (i) count(chars[i-1] + chars[i], 3)
      if (i > 1) count(chars[i-2] + chars[i-1] + chars[i], 4)
    }
  }
  if (!vector.some(Boolean)) count(text.trim(), 1)
  return vector
}

function storage(ctx: PluginContext) {
  if (!ctx.plugin.capabilities?.includes('workspace-vectors') || !ctx.storage.vectors) throw new RelayError('upgrade')
  return ctx.storage.vectors
}

export function saveLocal(ctx: PluginContext, message: PluginMessageText) {
  return storage(ctx).upsert({
    id: message.role + ':' + message.id, text: message.text, embedding: embedding(message.text),
  })
}

export async function searchLocal(ctx: PluginContext, query: string, limit: number) {
  const hits = await storage(ctx).search({ embedding: embedding(query), limit, threshold: 0.08, literal: query })
  return hits.map(hit => ({ id: hit.id, text: hit.text }))
}

export function clearLocal(ctx: PluginContext) {
  return storage(ctx).clear()
}
