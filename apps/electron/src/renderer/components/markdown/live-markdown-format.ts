import { EditorSelection, Transaction } from '@codemirror/state'
import type { EditorState, TransactionSpec } from '@codemirror/state'

const markers = {
  underline: ['<u>', '</u>'],
  strike: ['~~', '~~'],
} as const

export function toggleMarkdownFormat(state: EditorState, format: keyof typeof markers): TransactionSpec | null {
  if (state.readOnly) return null

  const [open, close] = markers[format]
  const markerLength = open.length + close.length
  const result = state.changeByRange((range) => {
    if (range.empty) return { range }

    let { from, to } = range
    const selection = state.sliceDoc(from, to)
    // 支持重新选中文字本身，也支持原样选中带标记的 Markdown。
    if (!selection.includes('\n') && selection === selection.trim()
      && !(selection.startsWith(open) && selection.endsWith(close))
      && from >= open.length
      && state.sliceDoc(from - open.length, from) === open
      && state.sliceDoc(to, Math.min(to + close.length, state.doc.length)) === close) {
      from -= open.length
      to += close.length
    }

    const lines = state.sliceDoc(from, to).split('\n').map((line) => {
      const text = line.trim()
      const wrapped = text.length > markerLength && text.startsWith(open) && text.endsWith(close)
      return { line, text, wrapped }
    })
    const remove = lines.every(({ text, wrapped }) => !text || wrapped)
    // <u> 和 GFM 删除线都需要在同一行成对出现。
    const insert = lines.map(({ line, text, wrapped }) => {
      if (!text || (!remove && wrapped)) return line
      const start = line.length - line.trimStart().length
      const formatted = remove ? text.slice(open.length, -close.length) : open + text + close
      return line.slice(0, start) + formatted + line.slice(start + text.length)
    }).join('\n')

    if (insert === state.sliceDoc(from, to)) return { range }
    const end = from + insert.length
    return {
      changes: { from, to, insert },
      range: range.anchor <= range.head ? EditorSelection.range(from, end) : EditorSelection.range(end, from),
    }
  })

  return result.changes.empty
    ? null
    : { ...result, annotations: Transaction.userEvent.of('input.format') }
}
