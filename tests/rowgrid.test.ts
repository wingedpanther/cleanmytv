// A named row that wraps like All apps (Discord), and an unlock that lasts until the TV restarts (#222).
import { describe, expect, it } from 'vitest'
import { clean } from '../src/main/home'

describe('settings for CleanMyTV Home 1.13.81', () => {
  it('keeps a row grid, and leaves it off folders, which already open as a grid', () => {
    const out = clean({
      rows: [{ name: 'Kids', apps: ['com.netflix.ninja'], grid: true }, { name: 'Music', apps: [] }],
      folders: [{ name: 'Tools', apps: [], grid: true }]
    })
    expect(out.rows).toEqual([{ name: 'Kids', apps: ['com.netflix.ninja'], grid: true }, { name: 'Music', apps: [] }])
    expect(out.folders).toEqual([{ name: 'Tools', apps: [] }])
  })

  it('takes an unlock that lasts until the TV restarts', () => {
    expect(clean({ lock_for: 'boot' }).lock_for).toBe('boot')
    expect(() => clean({ lock_for: 'forever' })).toThrow()
  })
})
