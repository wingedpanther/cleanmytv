// Grid, the Home layout the owner arranges: the screen inside the safe area is 12 columns by 6 rows, and each
// block sits on whole cells. The launcher keeps the same list and the same rules (Grid.kt).

// row1 to row3 show the owner's first three named rows, as Shelf does (#191).
export const GRID_IDS = ['clock', 'weather', 'quick', 'playing', 'continue', 'apps', 'recent', 'screentime', 'allapps', 'folders', 'music', 'row1', 'row2', 'row3'] as const
export type GridBlockId = (typeof GRID_IDS)[number]

/** One block: its top-left cell (from 1), and how many cells wide and tall. */
export interface GridBlock { id: GridBlockId; c: number; r: number; w: number; h: number }

export const GRID_COLS = 12
export const GRID_ROWS = 6

/** The smallest each block still reads at: columns, rows. */
export const GRID_MIN: Record<GridBlockId, [number, number]> = {
  clock: [3, 1], weather: [3, 1], quick: [1, 1], playing: [3, 2], continue: [4, 2], apps: [3, 2], recent: [3, 2], screentime: [3, 2], allapps: [2, 1],
  folders: [3, 2], music: [3, 1], row1: [3, 2], row2: [3, 2], row3: [3, 2]
}

/** The size a block starts at when it is added. */
export const GRID_START: Record<GridBlockId, [number, number]> = {
  clock: [4, 2], weather: [4, 1], quick: [3, 1], playing: [4, 2], continue: [8, 2], apps: [8, 2], recent: [6, 2], screentime: [4, 3], allapps: [2, 1],
  folders: [6, 2], music: [3, 1], row1: [8, 2], row2: [8, 2], row3: [8, 2]
}

/** Which of the owner's named rows a row block shows, from 0; null for the other blocks. */
export function gridRowIndex(id: GridBlockId): number | null {
  const m = /^row([1-3])$/.exec(id)
  return m ? Number(m[1]) - 1 : null
}

export const GRID_DEFAULT: GridBlock[] = [
  { id: 'clock', c: 1, r: 1, w: 4, h: 2 }, { id: 'weather', c: 5, r: 1, w: 4, h: 1 }, { id: 'quick', c: 10, r: 1, w: 3, h: 1 }, { id: 'playing', c: 9, r: 2, w: 4, h: 2 },
  { id: 'continue', c: 1, r: 3, w: 8, h: 2 }, { id: 'apps', c: 1, r: 5, w: 8, h: 2 }, { id: 'screentime', c: 9, r: 4, w: 4, h: 3 }
]

export function gridOverlap(a: GridBlock, b: GridBlock): boolean {
  return a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h
}

/** Inside the screen and no smaller than the block reads at. */
export function gridInside(b: GridBlock): boolean {
  const [mw, mh] = GRID_MIN[b.id]
  return Number.isInteger(b.c) && Number.isInteger(b.r) && Number.isInteger(b.w) && Number.isInteger(b.h) &&
    b.c >= 1 && b.r >= 1 && b.w >= mw && b.h >= mh && b.c + b.w - 1 <= GRID_COLS && b.r + b.h - 1 <= GRID_ROWS
}

/** [b] can sit there among [others]: inside the screen and on nobody else's cells. */
export function gridFits(others: GridBlock[], b: GridBlock): boolean {
  return gridInside(b) && others.every((o) => o.id === b.id || !gridOverlap(o, b))
}

/** A place for a block that isn't on the screen yet: its starting size where there is room, else its smallest. Null when nothing is free. */
export function gridPlace(blocks: GridBlock[], id: GridBlockId): GridBlock | null {
  for (const [w, h] of [GRID_START[id], GRID_MIN[id]]) {
    for (let r = 1; r + h - 1 <= GRID_ROWS; r++) {
      for (let c = 1; c + w - 1 <= GRID_COLS; c++) {
        const b = { id, c, r, w, h }
        if (gridFits(blocks, b)) return b
      }
    }
  }
  return null
}

/**
 * A list from a file or the TV, kept to what the launcher would keep: known blocks, once each, inside the
 * screen, clear of the ones before them. Null when it isn't a list, or, unless [lenient], when anything was dropped.
 */
export function gridClean(input: unknown, lenient = false): GridBlock[] | null {
  if (!Array.isArray(input)) return null
  const kept: GridBlock[] = []
  for (const x of input.slice(0, 24)) {
    const o = (x ?? {}) as Record<string, unknown>
    const b = { id: o.id, c: o.c, r: o.r, w: o.w, h: o.h } as GridBlock
    const ok = (GRID_IDS as readonly unknown[]).includes(b.id) && gridInside(b) && kept.every((k) => k.id !== b.id && !gridOverlap(k, b))
    if (ok) kept.push(b)
    else if (!lenient) return null
  }
  return kept
}

/** Where a block is on a screen [w] by [h] with the safe area [x], [y] and a 12-unit gap between cells. */
export function gridRect(b: GridBlock, w = 960, h = 540, x = 48, y = 27, gap = 12): { left: number; top: number; width: number; height: number; cw: number; rh: number } {
  const cw = (w - x * 2 + gap) / GRID_COLS
  const rh = (h - y * 2 + gap) / GRID_ROWS
  return { left: x + (b.c - 1) * cw, top: y + (b.r - 1) * rh, width: cw * b.w - gap, height: rh * b.h - gap, cw, rh }
}
