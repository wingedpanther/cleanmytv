import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { GRID_DEFAULT, GRID_IDS, GRID_MIN, GRID_START, gridClean, gridFits, gridInside, gridPlace, gridRect, gridRowIndex, type GridBlock } from '../src/shared/grid'
import { clean } from '../src/main/home'

describe('the Grid layout', () => {
  it('starts from blocks that are inside the screen and clear of each other', () => {
    for (const b of GRID_DEFAULT) expect(gridFits(GRID_DEFAULT, b)).toBe(true)
    expect(gridClean(GRID_DEFAULT)).toEqual(GRID_DEFAULT)
  })

  it('gives every block a smallest size no larger than its starting size', () => {
    for (const id of GRID_IDS) {
      expect(GRID_START[id][0]).toBeGreaterThanOrEqual(GRID_MIN[id][0])
      expect(GRID_START[id][1]).toBeGreaterThanOrEqual(GRID_MIN[id][1])
    }
  })

  it('knows the same blocks, at the same smallest sizes, as the launcher', () => {
    const kt = readFileSync('home/app/src/main/java/io/github/wingedpanther/cleanmytv/home/Grid.kt', 'utf8')
    const min = Object.fromEntries([...kt.matchAll(/"(\w+)" to \((\d) to (\d)\)/g)].map((m) => [m[1], [Number(m[2]), Number(m[3])]]))
    expect(min).toEqual(GRID_MIN)
  })

  it('has a block for each of the first three named rows (#191)', () => {
    expect(gridRowIndex('row1')).toBe(0)
    expect(gridRowIndex('row3')).toBe(2)
    expect(gridRowIndex('apps')).toBeNull()
    const withRow: GridBlock[] = [...GRID_DEFAULT.filter((b) => b.id !== 'screentime'), { id: 'row1', c: 9, r: 4, w: 4, h: 3 }]
    expect(gridClean(withRow)).toEqual(withRow)
  })

  it('refuses a block off the screen, too small, or on another block', () => {
    expect(gridInside({ id: 'clock', c: 10, r: 1, w: 4, h: 2 })).toBe(false)
    expect(gridInside({ id: 'playing', c: 1, r: 1, w: 3, h: 1 })).toBe(false)
    expect(gridInside({ id: 'clock', c: 1.5, r: 1, w: 4, h: 2 })).toBe(false)
    expect(gridFits(GRID_DEFAULT, { id: 'allapps', c: 1, r: 1, w: 2, h: 1 })).toBe(false)
    // A block may move over its own old cells.
    expect(gridFits(GRID_DEFAULT, { id: 'clock', c: 1, r: 1, w: 4, h: 1 })).toBe(true)
  })

  it('finds room for a new block, or says there is none', () => {
    const placed = gridPlace(GRID_DEFAULT, 'allapps')
    expect(placed).not.toBeNull()
    expect(gridFits(GRID_DEFAULT, placed as GridBlock)).toBe(true)
    const full: GridBlock[] = [{ id: 'apps', c: 1, r: 1, w: 12, h: 6 }]
    expect(gridPlace(full, 'clock')).toBeNull()
  })

  it('cleans a list the way the launcher does', () => {
    const odd = [...GRID_DEFAULT, { id: 'clock', c: 9, r: 1, w: 3, h: 1 }, { id: 'nope', c: 1, r: 1, w: 1, h: 1 }]
    expect(gridClean(odd)).toBeNull()
    expect(gridClean(odd, true)).toEqual(GRID_DEFAULT)
    expect(gridClean('x')).toBeNull()
  })

  it('goes to the TV only when every block is valid', () => {
    expect(clean({ grid_blocks: GRID_DEFAULT }).grid_blocks).toEqual(GRID_DEFAULT)
    expect(() => clean({ grid_blocks: [{ id: 'clock', c: 12, r: 1, w: 4, h: 2 }] })).toThrow()
    expect(clean({ grid_blocks: [{ id: 'clock', c: 12, r: 1, w: 4, h: 2 }] }, true).grid_blocks).toEqual([])
  })

  it('lays the cells out inside the safe area', () => {
    const first = gridRect({ id: 'clock', c: 1, r: 1, w: 12, h: 6 })
    expect(first).toMatchObject({ left: 48, top: 27, width: 864, height: 486 })
  })
})
