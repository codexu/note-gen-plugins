import { registerWorkspaceView, type PluginActivate, type EditorTextSnapshot, type PluginUiBlock } from '@notegen/plugin-api'
import { iconAction } from '../../../shared/icon-actions'
import { pager } from '../../../shared/note-tools'
import { record, workbench } from '../../../shared/workbench'
import { inspect, type Issue } from './inspect'

function visible(text: string) {
  const marked = text.replace(/\r?\n/g, '↵').replace(/\t/g, '⇥').replace(/ /g, '·')
  return marked.length > 140 ? marked.slice(0, 65) + '…' + marked.slice(-65) : marked || '∅'
}

export const activate: PluginActivate = ctx => {
  const kit = workbench(ctx)
  const { command, t, register } = kit
  let generation = ''
  let page = 0
  let preview = false
  let issues: Issue[] = []
  let snapshot: EditorTextSnapshot | undefined
  let limited = false
  let stale = false
  function reset() {
    snapshot = undefined; issues = []; preview = false; generation = ''; page = 0; stale = false; limited = false
  }
  kit.onReset(reset)
  const view = registerWorkspaceView(ctx, {
    id: command('view'),
    render: async ({ signal }) => {
      const editor = await ctx.editor.getActiveEditor()
      signal.throwIfAborted()
      if (!editor || editor.mode !== 'source' || editor.composing) {
        reset()
        return { blocks: [{ type: 'empty', title: t('请打开 Markdown 源码', 'Open Markdown source'),
          description: t('切换到源码模式，结束输入后再检查。', 'Switch to source mode and finish typing first.'), icon: 'file-text' },
          iconAction(command, { id: 'refresh', icon: 'list-checks', label: t('开始检查', 'Inspect') })] }
      }
      if (snapshot && (snapshot.editorId !== editor.editorId || snapshot.documentId !== editor.documentId || snapshot.revision !== editor.revision)) stale = true
      if (stale) return { blocks: [{ type: 'text', text: t('正文已变化，请重新检查。', 'Text changed. Inspect again.'), tone: 'warning' },
        iconAction(command, { id: 'refresh', icon: 'refresh-cw', label: t('重新检查', 'Inspect again') })] }
      if (!snapshot) {
        const next = await ctx.editor.getTextSnapshot({ editorId: editor.editorId, expectedRevision: editor.revision, format: 'markdown' })
        signal.throwIfAborted()
        if (next.text.length > 500000 || editor.size.lines > 30000) return { blocks: [{ type: 'text', tone: 'warning', text: t('单次检查上限为 50 万字符和 3 万行。', 'Inspect up to 500,000 characters and 30,000 lines at once.') }] }
        const result = inspect(next.text, t)
        snapshot = next
        issues = result.issues
        limited = result.limited
      }
      generation = kit.token()
      const fixes = issues.filter(item => item.edit).slice(0, 100)
      const shown = preview ? fixes : issues
      const pages = Math.ceil(shown.length / 12)
      page = Math.max(0, Math.min(page, pages - 1))
      const blocks: PluginUiBlock[] = [{ type: 'toolbar', id: 'tools', label: t('检查', 'Inspect'), actions: [
        { id: 'refresh', icon: 'refresh-cw', iconOnly: true, label: t('重新检查', 'Inspect again'), command: command('refresh') },
        ...(preview ? [{ id: 'back', icon: 'arrow-left', iconOnly: true, label: t('返回', 'Back'), command: command('back') }] : []),
      ] }]
      if (!issues.length) return { blocks: [...blocks, { type: 'empty', title: t('未发现格式问题', 'No issues found'), icon: 'check', description: editor.path?.slice(-160) ?? 'Markdown' }] }
      blocks.push({ type: 'heading', text: (preview ? t('待修复', 'Proposed fixes') : t('检查结果', 'Findings')) + ' · ' + shown.length })
      if (limited || issues.filter(v => v.edit).length > 100) blocks.push({ type: 'text', tone: 'warning', text: t('最多列出 500 项，每次修复前 100 个可修复项。', 'Up to 500 issues shown. Apply up to 100 fixes at a time.') })
      if (preview) blocks.push({ type: 'text', tone: 'muted', text: t('空格显示为 ·，换行显示为 ↵。应用时包含全部预览页。', 'Spaces appear as · and line breaks as ↵. Apply includes all preview pages.') })
      const start = page * 12
      blocks.push({ type: 'item-list', id: 'issues', generation, label: t('问题', 'Issues'), emptyText: '',
        openCommand: command('visit'), descriptionLines: 3, compact: true,
        items: shown.slice(start, start + 12).map((item, i) => ({
          id: String(start + i), label: 'L' + item.line + ' · ' + item.label, icon: 'file-text',
          description: preview && item.edit ? visible(snapshot!.text.slice(item.edit.from, item.edit.to)) + ' → ' + visible(item.edit.text) : item.text.slice(0, 200) || '↵',
          metadata: item.edit ? t('可修复', 'Fixable') : t('手动检查', 'Manual review'),
        })),
      }, ...pager(kit, generation, page, pages))
      if (fixes.length) blocks.push({
        type: 'layout', id: 'fixes', direction: 'row', gap: 'small', blocks: [
          iconAction(command, preview
            ? { id: 'apply', icon: 'check', label: t('应用修复', 'Apply fixes') }
            : { id: 'preview', icon: 'eye', label: t('预览修复', 'Preview fixes') }, { generation }),
          { type: 'badge', text: t('可修复', 'Fixable') + ' · ' + fixes.length },
        ],
      })
      return { blocks }
    },
  })
  function current(arg: unknown) {
    if (stale || !snapshot || record(arg).generation !== generation) throw new Error(t('请重新检查后操作。', 'Inspect the file again.'))
    return { editorId: snapshot.editorId, expectedRevision: snapshot.revision }
  }
  async function writeAccess() {
    if (!(await ctx.permissions.query('editor.write')).granted) throw new Error(t('定位与修复需要授权编辑器写入。', 'Allow editor writes to locate and fix issues.'))
  }
  for (const name of ['open', 'refresh']) register(name, async () => {
    reset()
    if (name === 'open') await ctx.ui.views.open(command('view'))
    await view.refresh()
  })
  register('page', async arg => { current(arg); page += record(arg).step === 1 ? 1 : -1; await view.refresh() })
  register('back', async () => { preview = false; page = 0; await view.refresh() })
  register('preview', async arg => { current(arg); preview = true; page = 0; await view.refresh() })
  register('visit', async arg => {
    await writeAccess()
    const target = current(arg)
    const item = (preview ? issues.filter(v => v.edit).slice(0, 100) : issues)[Number(record(arg).itemId)]
    if (item) await ctx.editor.setSelection({ ...target, from: item.from, to: item.from + item.text.length })
  })
  register('apply', async (arg, guard) => {
    await writeAccess()
    await guard()
    const target = current(arg)
    const edits = issues.flatMap(item => item.edit ? [item.edit] : []).slice(0, 100)
    if (!preview || !edits.length) return
    await ctx.editor.applyEdits({ ...target, edits })
    reset()
    await view.refresh()
    await ctx.ui.showNotice(t('已应用修复，可在编辑器中撤销。', 'Fixes applied. Undo in the editor if needed.'))
  })
  ctx.editor.onDidChangeActiveEditor(() => { reset(); void view.refresh() })
  ctx.editor.onDidChangeContent(event => {
    if (!snapshot || stale || event.editorId !== snapshot.editorId || event.revision === snapshot.revision) return
    stale = true
    void view.refresh()
  })
}
