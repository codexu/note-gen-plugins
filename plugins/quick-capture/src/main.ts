import type { PluginActivate, PluginCommandArgument, PluginUiBlock, NoteSnapshot } from '@notegen/plugin-api'
import { iconSubmit } from '../../../shared/icon-actions'
import { markdownLines } from '../../../shared/markdown-lines'
import { notePath, record, string, values, workbench } from '../../../shared/workbench'

type Draft = { target: string; path: string; heading: string; text: string; task: boolean }
type Plan = { path: string; revision?: number; position: number; insert: string }
type Session = { literal: boolean; dialog?: string; token: string; draft: Draft; plan?: Plan }

export const activate: PluginActivate = ctx => {
  const kit = workbench(ctx)
  const { t, register, command } = kit
  let active: Session | undefined
  const setting = (name: string) => string(ctx.settings.get(command(name))).trim()
  const expired = () => new Error(t('预览已过期，请重新收集。', 'Preview expired. Start another capture.'))
  function reset() {
    const dialog = active?.dialog
    active = undefined
    kit.clearDrafts()
    if (dialog) void ctx.ui.closeDialog(dialog).catch(() => {})
  }
  kit.onReset(reset)
  ctx.settings.onDidChange(reset)
  ctx.ui.onDidCloseDialog(event => {
    if (event.id === active?.dialog) { active = undefined; kit.clearDrafts() }
  })
  function current(s: Session) {
    ctx.signal.throwIfAborted()
    if (active !== s) throw expired()
  }
  async function display(s: Session, blocks: PluginUiBlock[]) {
    current(s)
    const options = { title: ctx.i18n.t('name'), content: { blocks } }
    if (s.dialog) return ctx.ui.updateDialog(s.dialog, options)
    const handle = await ctx.ui.openDialog(options)
    s.dialog = handle.id
    if (s !== active) await ctx.ui.closeDialog(handle.id).catch(() => {})
  }
  function session(arg: PluginCommandArgument, stage: 'edit' | 'confirm') {
    const input = record(arg)
    if (!active?.dialog || input.dialogId !== active.dialog || input.formId !== stage + '-' + active.token) throw expired()
    return active
  }
  async function edit(s: Session) {
    s.plan = undefined
    s.token = kit.token()
    const d = s.draft
    await display(s, [{
      type: 'form', id: 'edit-' + s.token, fields: [
        { type: 'textarea', id: 'text', label: t('记录内容', 'Capture'), required: true, maxLength: 10000, value: d.text,
          description: t('可插入 {{date}} 和 {{time}}。选中文字保持原样。', 'Use {{date}} and {{time}}. Selected text stays literal.') },
        { type: 'select', id: 'target', label: t('保存到', 'Destination'), value: d.target, options: [
          { value: 'inbox', label: t('收件箱', 'Inbox') }, { value: 'daily', label: t('今日日记', 'Today’s note') },
          { value: 'path', label: t('指定笔记', 'Specific note') },
        ] },
        { type: 'text', id: 'path', label: t('相对路径', 'Relative path'), value: d.path, placeholder: 'Notes/Project.md', maxLength: 500,
          visibleWhen: { field: 'target', equals: 'path' }, required: true },
        { type: 'text', id: 'heading', label: t('标题（留空追加到末尾）', 'Heading (blank for end of note)'), value: d.heading, maxLength: 150 },
        { type: 'checkbox', id: 'task', label: t('添加为待办事项', 'Add as a task'), value: d.task },
      ], ...iconSubmit(command, { id: 'preview', icon: 'eye', label: t('预览', 'Preview') }),
    }])
  }
  for (const name of ['open', 'selection']) register(name, async (_, guard) => {
    if (active) throw new Error(t('请先完成当前收集。', 'Finish the current capture first.'))
    if (!ctx.plugin.capabilities?.includes('note-patch')) throw new Error(t('请升级 NoteGen。', 'Update NoteGen.'))
    let text = ''
    if (name === 'selection') {
      const selection = await ctx.editor.getSelection()
      if (!selection || selection.empty || selection.text.length > 10000) throw new Error(t('请选中 1 至 10,000 个字符。', 'Select 1–10,000 characters.'))
      text = selection.text
    }
    await guard()
    active = { token: '', draft: { target: 'inbox', path: '', heading: '', text, task: false }, literal: name === 'selection' }
    try { await edit(active) } catch (error) { reset(); throw error }
  })
  register('preview', async (arg, guard) => {
    const s = session(arg, 'edit')
    const v = values(arg)
    const d = s.draft = { target: string(v.target), path: string(v.path), heading: string(v.heading).trim().replace(/^#+\s*/, ''),
      text: string(v.text), task: v.task === true }
    if (!d.text.trim() || d.text.length > 10000 || !['inbox', 'daily', 'path'].includes(d.target)) throw expired()
    const day = await ctx.calendar.resolveDay({ timeZone: setting('zone') || 'system', dayStartsAt: '00:00' })
    const date = day.logicalDate
    const expand = (value: string) => value.replace(/\{\{date\}\}/g, date).replace(/\{\{year\}\}/g, date.slice(0, 4))
      .replace(/\{\{month\}\}/g, date.slice(5, 7)).replace(/\{\{day\}\}/g, date.slice(8, 10)).replace(/\{\{time\}\}/g, day.localDateTime.slice(11, 16))
    const path = notePath(d.target === 'path' ? d.path : expand(setting(d.target)))
    await guard()
    current(s)
    if (!(await ctx.permissions.query('notes.write', path)).granted) throw new Error(t('请为目标目录授权写入。', 'Grant write access to the destination folder.'))
    let note: NoteSnapshot | undefined
    try { note = await ctx.notes.read({ path }) } catch (error) {
      if (record(error).code !== 'NotFound') throw error
    }
    const source = note?.content ?? ''
    if (source.length > 500000 || (source.match(/\n/g)?.length ?? 0) > 30000) {
      throw new Error(t('请选择不超过 50 万字符和 3 万行的笔记。', 'Choose a note within 500,000 characters and 30,000 lines.'))
    }
    const eol = source.includes('\r\n') ? '\r\n' : '\n'
    const { rows, unclosed } = markdownLines(source)
    if (unclosed) throw new Error(t('目标笔记有未闭合的代码块或 YAML。', 'Close the code fence or YAML header in the target note.'))
    let position = source.length
    let prefix = !note && d.target === 'daily' ? '# ' + date + eol + eol : ''
    if (d.heading) {
      const matches = rows.filter(row => row.heading?.title === d.heading)
      if (matches.length > 1) throw new Error(t('存在同名标题，请指定唯一标题。', 'Choose a unique heading.'))
      const hit = matches[0]
      if (!hit?.heading) prefix += '## ' + d.heading + eol + eol
      else {
        const level = hit.heading.level
        position = rows.find(row => row.start > hit.start && row.heading && row.heading.level <= level)?.start ?? source.length
      }
    }
    const before = source.slice(0, position)
    const gap = !before ? '' : (before.endsWith('\n') ? '' : eol) + (prefix && !before.endsWith(eol + eol) ? eol : '')
    const lines = (s.literal ? d.text : expand(d.text)).replace(/\r?\n$/, '').split(/\r?\n/)
    const body = d.task ? '- [ ] ' + lines.join(eol + '  ') : lines.join(eol)
    const insert = gap + prefix + body + eol + (position < source.length ? eol : '')
    if (insert.length > 20000) throw new Error(t('展开后内容过长，请分次收集。', 'Expanded text is too long. Split this capture.'))
    await guard()
    current(s)
    s.token = kit.token()
    s.plan = { path, revision: note?.revision, position, insert }
    await display(s, [
      { type: 'key-value', items: [
        { label: note ? t('追加到', 'Append to') : t('新建', 'Create'), value: path },
        { label: t('位置', 'Position'), value: d.heading || t('文件末尾', 'End of note') },
      ] },
      { type: 'text', text: insert },
      { type: 'form', id: 'confirm-' + s.token, fields: [{ type: 'checkbox', id: 'confirm', label: t('已核对目标和内容', 'I checked the destination and content'), value: false }],
        ...iconSubmit(command,
          { id: 'commit', icon: 'save', label: t('保存', 'Save') },
          { id: 'back', icon: 'arrow-left', label: t('返回编辑', 'Back to editing') },
        ) },
    ])
  })
  register('back', async arg => edit(session(arg, 'confirm')))
  register('commit', async (arg, guard) => {
    const s = session(arg, 'confirm')
    if (!s.plan) throw expired()
    if (values(arg).confirm !== true) return { message: t('请先核对预览。', 'Check the preview first.') }
    const { path, revision, position, insert } = s.plan
    await guard()
    current(s)
    s.plan = undefined
    try {
      if (revision === undefined) await ctx.notes.write({ path, content: insert, create: true })
      else await ctx.notes.patch({ path, expectedRevision: revision, edits: [{ from: position, to: position, expectedText: '', text: insert }] })
    } catch (error) {
      if (record(record(error).details).committed === true) reset()
      else if (s === active) await edit(s)
      throw error
    }
    reset()
    await ctx.ui.showNotice(t('已保存到 ', 'Saved to ') + path)
  })
}
