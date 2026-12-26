import type { NoteQueryItem, PluginActivate, PluginUiBlock } from '@notegen/plugin-api'
import { iconSubmit } from '../../../shared/icon-actions'
import { caption, collection, pager } from '../../../shared/note-tools'
import { record, string, values, workbench } from '../../../shared/workbench'

const defaults = { name: '', folder: '', tag: '', field: '', value: '', columns: 'status, author, rating', sort: 'recent' }
type Filter = typeof defaults
const key = 'views-v1'

function readFilter(raw: unknown): Filter {
  const data = record(raw)
  const result = { ...defaults }
  for (const name of Object.keys(result) as (keyof Filter)[]) {
    result[name] = typeof data[name] === 'string' ? string(data[name]).trim().slice(0, name === 'name' ? 64 : 120) : defaults[name]
  }
  result.folder = result.folder.replace(/^\/+|\/+$/g, '')
  result.tag = result.tag.replace(/^#/, '')
  return result
}
function fieldValue(item: NoteQueryItem, field: string) {
  if (!Object.prototype.hasOwnProperty.call(item.properties, field)) return ''
  const value = item.properties[field]
  return Array.isArray(value) ? value.join(', ') : String(value ?? '')
}
function compare(a: string, b: string) {
  if (!a || !b) return a ? -1 : b ? 1 : 0
  return Number.isFinite(Number(a)) && Number.isFinite(Number(b)) ? Number(a) - Number(b) : a.localeCompare(b)
}
export const activate: PluginActivate = async ctx => {
  const kit = workbench(ctx)
  const { t, register, command } = kit
  let filter = { ...defaults }
  let rows: NoteQueryItem[] = []
  let saved: Filter[] = []
  let resetKey = kit.token()
  function reset() { rows = []; filter = { ...defaults }; resetKey = kit.token() }
  const load = async () => {
    const current = (await ctx.workspace.getCurrent()).id
    const data = await ctx.storage.workspace.get(key)
    if ((await ctx.workspace.getCurrent()).id !== current) return
    if (data !== undefined && !Array.isArray(data)) throw new Error(t('无法读取已保存视图。', 'Cannot read saved views.'))
    saved = (data ?? []).slice(0, 12).map(readFilter).filter(row => row.name)
  }
  await load()
  ctx.workspace.onDidChange(async event => {
    if (!event.previous || event.previous.id === event.current.id) return
    saved = []
    reset()
    await load()
    await view.refresh()
  })
  const view = collection(ctx, kit, {
    query: () => ({ include: ['properties'] }), reset,
    panel: (items, generation, page) => {
      const root = string(ctx.settings.get(command('folder'))).trim().replace(/\/+$/, '')
      const folder = [root === '.' ? '' : root, filter.folder].filter(Boolean).join('/')
      const columns = [...new Set(filter.columns.split(/[,，]/).map(k => k.trim()).filter(Boolean))].slice(0, 6)
      const sortField = filter.field || columns[0] || ''
      rows = items.filter(item => {
        if (folder && !item.path.startsWith(folder + '/')) return false
        if (filter.tag && !item.tags.some(tag => tag.toLowerCase() === filter.tag.toLowerCase())) return false
        if (filter.field && filter.value && fieldValue(item, filter.field) !== filter.value) return false
        return true
      }).sort((a, b) => {
        const title = caption(a.path).localeCompare(caption(b.path)) || a.path.localeCompare(b.path)
        if (filter.sort === 'title') return title
        if (filter.sort === 'recent') return (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0) || title
        const left = fieldValue(a, sortField), right = fieldValue(b, sortField)
        return (filter.sort === 'asc' ? compare(left, right) : compare(right, left)) || title
      })
      const blocks: PluginUiBlock[] = []
      if (saved.length) blocks.push({ type: 'form', id: 'saved', resetKey, fields: [
        { type: 'select', id: 'name', label: t('保存的视图', 'Saved views'), value: saved.find(f => f.name === filter.name)?.name ?? saved[0].name,
          options: saved.map(f => ({ label: f.name, value: f.name })) },
      ], ...iconSubmit(command,
        { id: 'load', icon: 'folder-open', label: t('打开视图', 'Open view') },
        { id: 'remove', icon: 'trash-2', label: t('删除视图', 'Delete view') },
      ) })
      const text = (id: keyof Filter, label: string, placeholder: string) => ({
        type: 'text' as const, id, label, placeholder, value: filter[id], maxLength: id === 'name' ? 64 : 120,
      })
      blocks.push({ type: 'section', id: 'settings', title: t('筛选与列设置', 'Filters and columns'), collapsible: true, defaultOpen: !items.length,
        blocks: [{ type: 'form', id: 'query', resetKey, fields: [
          text('folder', t('子目录', 'Subfolder'), 'Reading'), text('tag', t('标签', 'Tag'), '#books'),
          text('field', t('筛选或排序字段', 'Filter or sort field'), 'status'), text('value', t('属性值（留空不限）', 'Value (blank for all)'), t('阅读中', 'Reading')),
          text('columns', t('显示属性（最多六列）', 'Properties (up to six)'), 'status, author, rating'),
          { type: 'select', id: 'sort', label: t('排序', 'Sort'), value: filter.sort, options: [
            { value: 'recent', label: t('最近修改', 'Recently modified') }, { value: 'title', label: t('文件名', 'File name') },
            { value: 'asc', label: t('属性升序', 'Property ascending') }, { value: 'desc', label: t('属性降序', 'Property descending') },
          ] },
          text('name', t('视图名称', 'View name'), t('我的书架', 'My bookshelf')),
        ], ...iconSubmit(command,
          { id: 'filter', icon: 'list-filter', label: t('应用筛选', 'Apply filters') },
          { id: 'save', icon: 'save', label: t('保存视图', 'Save view') },
        ) }],
      })
      const pages = Math.ceil(rows.length / 25)
      const start = Math.max(0, Math.min(page, pages - 1)) * 25
      blocks.push({ type: 'heading', text: (filter.name || t('全部笔记', 'Notes')) + ' · ' + rows.length })
      if (rows.length) blocks.push({
        type: 'table', id: 'results', columns: [t('笔记', 'Note'), ...columns, t('标签', 'Tags'), t('路径', 'Path')],
        rows: rows.slice(start, start + 25).map((item, index) => [
          { text: caption(item.path).slice(0, 155), command: command('visit'), argument: { generation, index: start + index } },
          ...columns.map(column => fieldValue(item, column).slice(0, 500) || '—'),
          item.tags.map(tag => '#' + tag).join(' ').slice(0, 500) || '—', item.path.slice(-1000),
        ]),
      })
      else blocks.push({ type: 'empty', icon: 'table-2', title: t('没有符合条件的笔记', 'No matching notes'),
        description: t('检查子目录、标签或笔记开头的 YAML 属性。', 'Check the folder, tag or YAML properties at the beginning of the note.') })
      return { blocks: [...blocks, ...pager(kit, generation, page, pages)], pages }
    },
  })
  for (const name of ['filter', 'save']) register(name, async (arg, guard) => {
    if (record(arg).formId !== 'query') return ctx.ui.views.open(command('view'))
    const next = readFilter(values(arg))
    if (next.value && !next.field) throw new Error(t('请填写要筛选的字段。', 'Enter a property to filter by.'))
    if (name === 'save') {
      if (!next.name) throw new Error(t('请先填写视图名称。', 'Name this view first.'))
      const rest = saved.filter(item => item.name !== next.name)
      if (rest.length >= 12) throw new Error(t('最多保存 12 个视图。', 'Save up to 12 views.'))
      if (rest.length !== saved.length && await ctx.ui.prompt({ type: 'confirm', title: t('替换同名视图？', 'Replace saved view?'), description: next.name }) !== true) return
      await guard()
      await ctx.storage.workspace.set(key, [next, ...rest])
      saved = [next, ...rest]
    }
    filter = next
    resetKey = kit.token()
    await view.redraw()
  })
  for (const name of ['load', 'remove']) register(name, async (arg, guard) => {
    const entry = saved.find(row => row.name === values(arg).name)
    if (!entry) return ctx.ui.views.open(command('view'))
    if (name === 'remove') {
      if (await ctx.ui.prompt({ type: 'confirm', title: t('删除已保存的视图？', 'Delete saved view?'), description: entry.name }) !== true) return
      await guard()
      const next = saved.filter(row => row !== entry)
      await ctx.storage.workspace.set(key, next)
      saved = next
      if (filter.name === entry.name) reset()
    } else filter = { ...entry }
    resetKey = kit.token()
    await view.redraw()
  })
  register('visit', async (arg, guard) => {
    view.current(arg)
    const selected = rows[Number(record(arg).index)]
    if (selected) await kit.open(selected.path, guard)
  })
}
