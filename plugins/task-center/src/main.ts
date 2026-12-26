import type { NoteTask, PluginActivate, PluginUiBlock } from '@notegen/plugin-api'
import { iconSubmit } from '../../../shared/icon-actions'
import { collection, pager } from '../../../shared/note-tools'
import { record, string, values, workbench } from '../../../shared/workbench'

type Row = { path: string; revision: number; task: NoteTask }
function day(offset = 0) {
  const now = new Date()
  now.setDate(now.getDate() + offset)
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
}

export const activate: PluginActivate = ctx => {
  const kit = workbench(ctx)
  const { t, command, register } = kit
  const groups = [
    ['late', t('已逾期', 'Overdue')], ['today', t('今天', 'Today')], ['week', t('未来七天', 'Next seven days')],
    ['later', t('更晚', 'Later')], ['none', t('没有日期', 'Undated')], ['done', t('已完成', 'Completed')],
  ]
  let status = 'active'
  let query = ''
  let tag = ''
  let rows: Row[] = []
  const list = collection(ctx, kit, {
    query: () => ({ include: ['tasks'] }),
    reset: () => { rows = []; query = ''; tag = ''; status = 'active' },
    panel: (items, generation, page) => {
      const today = day(), week = day(7)
      const bucket = ({ checked, due }: NoteTask) => checked ? 'done' : !due ? 'none' : due < today ? 'late'
        : due === today ? 'today' : due <= week ? 'week' : 'later'
      const all: Row[] = []
      for (const note of items) {
        for (const task of note.tasks) {
          if (query && !(task.text + ' ' + note.path).toLowerCase().includes(query.toLowerCase())) continue
          if (tag && !task.text.split(/\s+/).some(word => word.toLowerCase().replace(/[，。,.]+$/, '') === '#' + tag.toLowerCase())) continue
          all.push({ path: note.path, revision: note.revision, task })
        }
      }
      const done = all.filter(row => row.task.checked).length
      rows = all.filter(({ task }) => status === 'all' || (status === 'active' ? !task.checked : bucket(task) === status))
        .sort((a, b) => Number(a.task.checked) - Number(b.task.checked) ||
          (a.task.due || 'z').localeCompare(b.task.due || 'z') || a.path.localeCompare(b.path) || a.task.line - b.task.line)
      const blocks: PluginUiBlock[] = [
        { type: 'form', id: 'filters', ...iconSubmit(command, { id: 'filter', icon: 'list-filter', label: t('筛选', 'Filter') }), fields: [
          { type: 'select', id: 'status', label: t('任务范围', 'Show'), value: status, options: [
            { label: t('待办', 'Open') + ' · ' + (all.length - done), value: 'active' },
            { label: t('全部', 'All') + ' · ' + all.length, value: 'all' },
            ...groups.map(([value, label]) => ({ value, label: label + ' · ' + all.filter(row => bucket(row.task) === value).length })),
          ] },
          { type: 'search', id: 'search', label: t('搜索任务或文件名', 'Task or file'), value: query, maxLength: 120 },
          { type: 'text', id: 'tag', label: t('任务标签', 'Task tag'), value: tag, placeholder: '#project', maxLength: 100 },
        ] },
      ]
      if (all.length) blocks.push({ type: 'progress', value: Math.round(done * 100 / all.length), label: t('已完成 ', 'Completed ') + done + ' / ' + all.length })
      if (!rows.length) blocks.push({ type: 'empty', icon: 'list-todo', title: t('没有匹配的任务', 'No matching tasks'),
        description: t('在授权目录的笔记中试试下方写法。', 'Try this in a note in the approved folder.') + '\n- [ ] ' + t('整理笔记', 'Organize notes') + ' #project 📅 ' + today })
      const pages = Math.ceil(rows.length / 24)
      const start = Math.max(0, Math.min(page, pages - 1)) * 24
      for (const [id, title] of groups) {
        const tasks = rows.slice(start, start + 24).flatMap(({ path, task }, index) => bucket(task) !== id ? [] : [{
          id: String(start + index), label: task.text.replace(/📅\s*\d{4}-\d{2}-\d{2}/g, '').trim() || t('未命名任务', 'Untitled task'),
          metadata: [task.due, path.slice(-300), 'L' + task.line].filter(Boolean).join(' · '), checked: task.checked,
        }])
        if (tasks.length) blocks.push({ type: 'section', id: 'group-' + id, title, collapsible: true, blocks: [
          { type: 'item-list', id, generation, label: title, emptyText: '', items: tasks, openCommand: command('visit'), toggleCommand: command('toggle') },
        ] })
      }
      return { blocks: [...blocks, ...pager(kit, generation, page, pages)], pages }
    },
  })
  register('filter', async arg => {
    const fields = values(arg)
    if (!fields.status) return ctx.ui.views.open(command('view'))
    query = string(fields.search).trim()
    tag = string(fields.tag).trim().replace(/^#/, '')
    status = string(fields.status)
    await list.redraw()
  })
  function selected(arg: unknown) {
    list.current(arg)
    const row = rows[Number(record(arg).itemId)]
    if (!row) throw new Error(t('请重新选择任务。', 'Select a task again.'))
    return row
  }
  register('visit', async (arg, guard) => kit.open(selected(arg).path, guard))
  register('toggle', async (arg, guard) => {
    const { path, revision, task } = selected(arg)
    const checked = record(arg).checked
    if (typeof checked !== 'boolean' || checked === task.checked) return
    if (!ctx.plugin.capabilities?.includes('note-patch')) throw new Error(t('请升级 NoteGen。', 'Update NoteGen.'))
    if (!(await ctx.permissions.query('notes.write', path)).granted) throw new Error(t('为任务目录授权写入后才能勾选。', 'Allow writing to the task folder to toggle a checkbox.'))
    await guard()
    list.current(arg)
    try {
      await ctx.notes.patch({ path, expectedRevision: revision, edits: [
        { from: task.offset, to: task.offset + 1, expectedText: task.marker, text: checked ? 'x' : ' ' },
      ] })
    } finally { await list.refresh() }
  })
}
