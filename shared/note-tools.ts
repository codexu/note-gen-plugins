import { registerWorkspaceView, type NoteQueryItem, type NoteQueryOptions, type PluginContext, type PluginUiBlock } from '@notegen/plugin-api'
import { iconAction } from './icon-actions'
import { record, string, workbench } from './workbench'

export type Kit = ReturnType<typeof workbench>
export function caption(path: string) {
  return path.slice(path.lastIndexOf('/') + 1).replace(/\.(md|markdown)$/i, '') || path
}

export function pager(kit: Kit, generation: string, page: number, pages: number): PluginUiBlock[] {
  if (pages <= 1) return []
  const { t, command } = kit
  return [{ type: 'layout', id: 'pagination', direction: 'row', gap: 'small', blocks: [
    { type: 'toolbar', id: 'pages', label: t('翻页', 'Pages'), actions: [
      { id: 'prev', icon: 'arrow-left', iconOnly: true, label: t('上一页', 'Previous'), command: command('page'), disabled: page === 0, argument: { generation, step: -1 } },
      { id: 'next', icon: 'arrow-right', iconOnly: true, label: t('下一页', 'Next'), command: command('page'), disabled: page + 1 >= pages, argument: { generation, step: 1 } },
    ] },
    { type: 'badge', text: Math.min(page + 1, pages) + ' / ' + pages },
  ] }]
}

// Fetch in bounded groups. Keep only structured data in the guest and drop it on invalidation.
export function collection(ctx: PluginContext, kit: Kit, options: {
  query: () => NoteQueryOptions
  panel: (items: NoteQueryItem[], generation: string, page: number) => { blocks: PluginUiBlock[]; pages: number }
  reset: () => void
}) {
  const { command, register, t } = kit
  let results: NoteQueryItem[] = []
  let cursor: string | undefined
  let incomplete = false
  let dirty = true
  let append = false
  let page = 0
  let generation = ''
  let size = 0
  const view = registerWorkspaceView(ctx, {
    id: command('view'),
    render: async ({ signal }) => {
      const query = options.query()
      const root = string(ctx.settings.get(command('folder'))).trim() || '.'
      try {
        if (!ctx.plugin.capabilities?.includes('note-query')) throw new Error(t('请升级 NoteGen 桌面版。', 'Update NoteGen Desktop.'))
        if (!(await ctx.permissions.query('notes.read', root)).granted || !(await ctx.permissions.query('notes.list', root)).granted) {
          throw new Error(t('请在插件设置中为同一目录授权列出和读取笔记。', 'Allow listing and reading notes in the same folder.'))
        }
        signal.throwIfAborted()
        if (dirty) {
          const next = append ? results.slice() : []
          let partial = append && incomplete
          let after = append ? cursor : undefined
          let bytes = append ? size : 0
          for (let i = 0; i < 4; i++) {
            const batch = await ctx.notes.query({ ...query, folder: root, cursor: after, limit: 25 })
            signal.throwIfAborted()
            partial ||= batch.incomplete || (batch.truncated && !batch.nextCursor)
            after = batch.nextCursor
            bytes += JSON.stringify(batch.items).length
            next.push(...batch.items)
            if (bytes > 2000000) { partial ||= !!after; after = undefined; break }
            if (!after) break
          }
          results = [...new Map(next.map(item => [item.path, item])).values()]
          size = bytes
          cursor = after
          incomplete = partial
          dirty = false
          append = false
        }
        generation = kit.token()
        const panel = options.panel(results, generation, page)
        page = Math.min(page, Math.max(0, panel.pages - 1))
        const blocks: PluginUiBlock[] = [
          { type: 'toolbar', id: 'source', label: t('范围', 'Scope'), actions: [
            { id: 'refresh', label: t('刷新', 'Refresh'), icon: 'refresh-cw', iconOnly: true, command: command('refresh') },
            ...(cursor ? [{ id: 'more', label: t('继续加载', 'Load more'), icon: 'plus', iconOnly: true, command: command('more'), argument: { generation } }] : []),
          ] },
          { type: 'text', tone: 'muted', text: t('范围 · ', 'Scope · ') + (root === '.' ? t('工作区根目录', 'Workspace root') : root.slice(0, 500)) },
        ]
        if (cursor || incomplete) blocks.push({ type: 'text', tone: 'warning', text: [
          cursor ? t('仅显示已加载的笔记。', 'Showing loaded notes only.') : '',
          incomplete ? t('部分内容超限、格式异常或已不可用。', 'Some content exceeded limits, was malformed or became unavailable.') : '',
        ].join(' ').trim() })
        return { blocks: [...blocks, ...panel.blocks] }
      } catch (error) {
        if (!signal.aborted) { clear(); options.reset() }
        return { blocks: [{ type: 'text', tone: 'warning', text: String(error).slice(0, 300) },
          iconAction(command, { id: 'refresh', icon: 'refresh-cw', label: t('重试', 'Retry') })] }
      }
    },
  })
  function clear() {
    results = []; cursor = undefined; generation = ''; incomplete = false; page = 0; size = 0; dirty = true; append = false
  }
  function refresh() { clear(); return view.refresh() }
  function redraw() { page = 0; return view.refresh() }
  function current(arg: unknown) {
    if (!generation || record(arg).generation !== generation) throw new Error(t('列表已更新，请重新选择。', 'List changed. Select again.'))
  }
  register('open', async () => { clear(); await ctx.ui.views.open(command('view')); await view.refresh() })
  register('refresh', async () => refresh())
  register('more', async arg => {
    current(arg)
    if (!cursor) return
    append = true; dirty = true
    await view.refresh()
  })
  register('page', async arg => {
    current(arg)
    page = Math.max(0, page + (record(arg).step === 1 ? 1 : -1))
    await view.refresh()
  })
  ctx.notes.onDidChange(() => { void refresh() })
  ctx.settings.onDidChange(() => { options.reset(); void refresh() })
  kit.onReset(() => { clear(); options.reset() })
  return { current, refresh, redraw }
}
