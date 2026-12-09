import { describe, expect, it } from 'vitest'
import { followNewApps } from '../src/shared/rows'

const g = (name: string, apps: string[] = []) => ({ name, apps })

describe('followNewApps', () => {
  it('follows a rename, letter by letter, through an empty name', () => {
    const at = { current: null as number | null }
    const a = [g('Watch'), g('Music')]
    const b = [g(''), a[1]]
    expect(followNewApps('Watch', a, b, at)).toBe('Watch')
    const c = [g('F'), a[1]]
    expect(followNewApps('Watch', b, c, at)).toBe('F')
    const d = [g('Films'), a[1]]
    expect(followNewApps('F', c, d, at)).toBe('Films')
  })
  it('stays with its row when the rows are moved or another is renamed', () => {
    const at = { current: null as number | null }
    const a = [g('Watch'), g('Music')]
    expect(followNewApps('Music', a, [a[1], a[0]], at)).toBe('Music')
    expect(followNewApps('Music', a, [g('Films'), a[1]], at)).toBe('Music')
  })
  it('goes back to All apps when its row is removed', () => {
    const at = { current: null as number | null }
    const a = [g('Watch'), g('Music')]
    expect(followNewApps('Watch', a, [a[1]], at)).toBe('')
    expect(followNewApps('Music', a, [a[1]], at)).toBe('Music')
  })
  it('leaves the dock and All apps alone', () => {
    const at = { current: null as number | null }
    expect(followNewApps('dock', [g('A')], [g('B')], at)).toBe('dock')
    expect(followNewApps('', [g('A')], [g('B')], at)).toBe('')
  })
})
