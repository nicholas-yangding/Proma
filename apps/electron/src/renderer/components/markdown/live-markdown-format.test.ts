import { describe, expect, test } from 'bun:test'
import { EditorSelection, EditorState } from '@codemirror/state'
import { toggleMarkdownFormat } from './live-markdown-format'

describe('Markdown 编辑器快捷格式', () => {
  test('选中文本后连续切换下划线，恢复原文并保留反向选区', () => {
    const original = EditorState.create({ doc: '前 正文 后', selection: { anchor: 4, head: 2 } })
    const underlined = original.update(toggleMarkdownFormat(original, 'underline')!).state
    expect(underlined.doc.toString()).toBe('前 <u>正文</u> 后')
    expect(underlined.selection.main.anchor).toBeGreaterThan(underlined.selection.main.head)
    const restored = underlined.update(toggleMarkdownFormat(underlined, 'underline')!).state
    expect(restored.doc.toString()).toBe(original.doc.toString())
    expect(restored.selection.eq(original.selection)).toBe(true)
  })

  test('仅选中删除线内的文字，切换时移除两侧标记', () => {
    const original = EditorState.create({ doc: '前 ~~正文~~ 后', selection: { anchor: 4, head: 6 } })
    const restored = original.update(toggleMarkdownFormat(original, 'strike')!).state
    expect(restored.doc.toString()).toBe('前 正文 后')
    expect(restored.sliceDoc(restored.selection.main.from, restored.selection.main.to)).toBe('正文')
  })

  test('选择多行时逐行添加删除线，保留空行与空白', () => {
    const doc = '甲  \n\n  乙'
    const original = EditorState.create({ doc, selection: { anchor: 0, head: doc.length } })
    const marked = original.update(toggleMarkdownFormat(original, 'strike')!).state
    expect(marked.doc.toString()).toBe('~~甲~~  \n\n  ~~乙~~')
    expect(marked.update(toggleMarkdownFormat(marked, 'strike')!).state.doc.toString()).toBe(doc)
  })

  test('有多个不连续选区时，在同一个事务中格式化每个选区', () => {
    const original = EditorState.create({
      doc: '甲 和 乙',
      selection: EditorSelection.create([EditorSelection.range(0, 1), EditorSelection.range(4, 5)]),
      extensions: EditorState.allowMultipleSelections.of(true),
    })
    const marked = original.update(toggleMarkdownFormat(original, 'strike')!).state
    expect(marked.doc.toString()).toBe('~~甲~~ 和 ~~乙~~')
    expect(marked.selection.ranges.map(({ from, to }) => marked.sliceDoc(from, to))).toEqual(['~~甲~~', '~~乙~~'])
  })

  test('只读、空选区与纯空白选区都不产生文本修改', () => {
    const readOnly = EditorState.create({
      doc: '甲',
      selection: { anchor: 0, head: 1 },
      extensions: EditorState.readOnly.of(true),
    })
    const empty = EditorState.create({ doc: '甲' })
    const whitespace = EditorState.create({ doc: '  ', selection: { anchor: 0, head: 2 } })
    for (const state of [readOnly, empty, whitespace]) {
      expect(toggleMarkdownFormat(state, 'underline')).toBeNull()
    }
  })
})
