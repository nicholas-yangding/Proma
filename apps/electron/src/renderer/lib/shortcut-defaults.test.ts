import { afterEach, describe, expect, test } from 'bun:test'
import { DEFAULT_SHORTCUTS, MARKDOWN_EDITOR_SHORTCUTS } from './shortcut-defaults'
import { checkConflict, isMac, matchesShortcut, suspendShortcutDispatch, updateShortcutOverrides } from './shortcut-registry'

test('Given 默认快捷键 When 使用 Command/Ctrl+K Then 搜索和清除上下文绑定不同', () => {
  const search = DEFAULT_SHORTCUTS.find((shortcut) => shortcut.id === 'global-search')
  const clear = DEFAULT_SHORTCUTS.find((shortcut) => shortcut.id === 'clear-context')
  expect(search).toMatchObject({ defaultMac: 'Cmd+K', defaultWin: 'Ctrl+K' })
  expect(clear?.defaultMac).not.toBe(search?.defaultMac)
  expect(clear?.defaultWin).not.toBe(search?.defaultWin)
})

describe('native zoom shortcuts', () => {
  test('includes readonly zoom controls for every Electron menu role', () => {
    expect(DEFAULT_SHORTCUTS.find((shortcut) => shortcut.id === 'zoom-in')).toMatchObject({
      defaultMac: 'Cmd+Plus',
      defaultWin: 'Ctrl+Plus',
      readonly: true,
    })
    expect(DEFAULT_SHORTCUTS.find((shortcut) => shortcut.id === 'zoom-out')).toMatchObject({
      defaultMac: 'Cmd+Minus',
      defaultWin: 'Ctrl+Minus',
      readonly: true,
    })
    expect(DEFAULT_SHORTCUTS.find((shortcut) => shortcut.id === 'reset-zoom')).toMatchObject({
      defaultMac: 'Cmd+0',
      defaultWin: 'Ctrl+0',
      readonly: true,
    })
  })
})

describe('Markdown 编辑器快捷键', () => {
  const { save, strike, underline } = MARKDOWN_EDITOR_SHORTCUTS
  const platform = isMac ? 'mac' : 'win'
  const modifier = isMac ? 'Cmd' : 'Ctrl'
  const key = (value: string, shiftKey = false) => ({
    key: value,
    metaKey: isMac,
    ctrlKey: !isMac,
    shiftKey,
    altKey: false,
    isComposing: false,
  })

  afterEach(() => updateShortcutOverrides({}))

  test('默认快捷键保存文件并切换两种格式', () => {
    expect(matchesShortcut(save, key('s'))).toBe(true)
    expect(matchesShortcut(underline, key('u'))).toBe(true)
    expect(matchesShortcut(strike, key('X', true))).toBe(true)
    expect(matchesShortcut(strike, key('x'))).toBe(false)
  })

  test('重绑、禁用和恢复会立即更新匹配与冲突检测', () => {
    updateShortcutOverrides({ [underline]: { [platform]: `${modifier}+Shift+U` } })
    expect(matchesShortcut(underline, key('u'))).toBe(false)
    expect(matchesShortcut(underline, key('U', true))).toBe(true)
    expect(checkConflict(`${modifier}+Shift+U`, strike)).toBe(underline)
    expect(checkConflict(`${modifier}+K`, underline)).toBe('global-search')

    updateShortcutOverrides({ [underline]: { [platform]: null } })
    expect(matchesShortcut(underline, key('U', true))).toBe(false)
    expect(checkConflict(`${modifier}+U`, strike)).toBeNull()

    updateShortcutOverrides({})
    expect(matchesShortcut(underline, key('u'))).toBe(true)
  })

  test('录制或输入法组合期间不触发编辑命令', () => {
    const resume = suspendShortcutDispatch()
    try {
      expect(matchesShortcut(underline, key('u'))).toBe(false)
    } finally {
      resume()
    }
    expect(matchesShortcut(underline, { ...key('u'), isComposing: true })).toBe(false)
    expect(matchesShortcut(underline, key('u'))).toBe(true)
  })
})
