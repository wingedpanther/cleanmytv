// The Grid layout's editor: the TV screen as a board of 12 by 6 cells. Drag a block to move it, drag its
// corner to resize it. A block only lands where it fits, so the TV never gets one off the screen or on another.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import type { HomeConfig, TvApp } from '@shared/api'
import { GRID_COLS, GRID_DEFAULT, GRID_IDS, GRID_MIN, GRID_ROWS, gridFits, gridPlace, gridRect, gridRowIndex, type GridBlock, type GridBlockId } from '@shared/grid'
import { t } from '../lib/i18n'
import { GridFace } from './HomePreview'

const W = 960
const H = 540

const NAMES: Record<Exclude<GridBlockId, 'row1' | 'row2' | 'row3'>, string> = {
  clock: t('Clock'), weather: t('Weather'), quick: t('Top bar icons'), playing: t('Now playing'), continue: t('Continue watching'),
  apps: t('Favourites'), recent: t('Recently used'), screentime: t('Screen time'), allapps: t('All apps'),
  folders: t('Folders'), music: t('Music bars')
}

/** A block's name; a row block goes by the row it shows (#191). */
function blockName(id: GridBlockId, cfg: HomeConfig): string {
  const i = gridRowIndex(id)
  if (i === null) return NAMES[id as keyof typeof NAMES]
  const row = cfg.rows[i]?.name.trim()
  return row ? t('Row: {name}', { name: row }) : t('Rows')
}

interface Drag { id: GridBlockId; size: boolean; x: number; y: number; from: GridBlock; now: GridBlock; ok: boolean }

export function GridEditor({ cfg, apps, onChange }: { cfg: HomeConfig; apps: TvApp[]; onChange: (blocks: GridBlock[]) => void }): ReactNode {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.6)
  const [picked, setPicked] = useState<GridBlockId | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const blocks = cfg.grid_blocks
  useEffect(() => {
    const el = box.current
    if (!el) return
    const fit = (): void => setScale(el.clientWidth / W)
    fit()
    const seen = new ResizeObserver(fit)
    seen.observe(el)
    return () => seen.disconnect()
  }, [])

  const start = (e: ReactPointerEvent, b: GridBlock, size: boolean): void => {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setPicked(b.id)
    setDrag({ id: b.id, size, x: e.clientX, y: e.clientY, from: b, now: b, ok: true })
  }
  const move = (e: ReactPointerEvent): void => {
    if (!drag) return
    const { cw, rh } = gridRect(drag.from, W, H)
    const dc = Math.round((e.clientX - drag.x) / scale / cw)
    const dr = Math.round((e.clientY - drag.y) / scale / rh)
    const f = drag.from
    const [mw, mh] = GRID_MIN[f.id]
    const now: GridBlock = drag.size
      ? { ...f, w: Math.min(GRID_COLS - f.c + 1, Math.max(mw, f.w + dc)), h: Math.min(GRID_ROWS - f.r + 1, Math.max(mh, f.h + dr)) }
      : { ...f, c: Math.min(GRID_COLS - f.w + 1, Math.max(1, f.c + dc)), r: Math.min(GRID_ROWS - f.h + 1, Math.max(1, f.r + dr)) }
    setDrag({ ...drag, now, ok: gridFits(blocks, now) })
  }
  const drop = (): void => {
    if (!drag) return
    const { now, from, ok } = drag
    setDrag(null)
    if (ok && (now.c !== from.c || now.r !== from.r || now.w !== from.w || now.h !== from.h)) onChange(blocks.map((b) => (b.id === now.id ? now : b)))
  }

  // The keyboard does what dragging does: arrows move the block a cell, Shift and arrows resize it, Delete takes it off.
  const key = (e: ReactKeyboardEvent, f: GridBlock): void => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      onChange(blocks.filter((b) => b.id !== f.id))
      return
    }
    const d = step[e.key]
    if (!d) return
    e.preventDefault()
    const [mw, mh] = GRID_MIN[f.id]
    const now: GridBlock = e.shiftKey
      ? { ...f, w: Math.min(GRID_COLS - f.c + 1, Math.max(mw, f.w + d[0])), h: Math.min(GRID_ROWS - f.r + 1, Math.max(mh, f.h + d[1])) }
      : { ...f, c: Math.min(GRID_COLS - f.w + 1, Math.max(1, f.c + d[0])), r: Math.min(GRID_ROWS - f.h + 1, Math.max(1, f.r + d[1])) }
    if ((now.c !== f.c || now.r !== f.r || now.w !== f.w || now.h !== f.h) && gridFits(blocks, now)) onChange(blocks.map((b) => (b.id === f.id ? now : b)))
  }

  const add = (id: GridBlockId): void => {
    const b = gridPlace(blocks, id)
    if (!b) return
    setPicked(id)
    onChange([...blocks, b])
  }
  const sel = drag?.now ?? blocks.find((b) => b.id === picked) ?? null
  const lines: CSSProperties = (() => {
    const r = gridRect({ id: 'clock', c: 1, r: 1, w: 1, h: 1 }, W, H)
    return {
      position: 'absolute', left: 48 - 6, top: 27 - 6, right: 48 - 6, bottom: 27 - 6, pointerEvents: 'none',
      backgroundImage: 'linear-gradient(rgba(240,235,229,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(240,235,229,0.14) 1px, transparent 1px)',
      backgroundSize: `${r.cw}px ${r.rh}px`, borderRight: '1px solid rgba(240,235,229,0.14)', borderBottom: '1px solid rgba(240,235,229,0.14)'
    }
  })()

  return (
    <div className="grid-editor">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <p style={{ margin: 0, fontWeight: 600 }}>{t('Arrange the blocks')}</p>
        <button className="btn ghost" onClick={() => onChange(GRID_DEFAULT)}>{t('Start again')}</button>
      </div>
      <p className="small muted" style={{ marginTop: 0 }}>{t('Drag a block to move it. Drag its corner to resize it. It turns red where it doesn\'t fit, and goes back when you let go there.')}</p>
      <p className="small muted" style={{ marginTop: 0 }}>{t('With the keyboard: Tab to a block, then the arrows move it, Shift and the arrows resize it, and Delete takes it off.')}</p>
      <div ref={box} style={{ height: H * scale, borderRadius: 8, overflow: 'hidden', background: cfg.background, touchAction: 'none', userSelect: 'none' }} aria-label={t('The TV screen as a grid')}>
        <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: '0 0', position: 'relative', color: '#F0EBE5', fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }}>
          <div style={lines} />
          {blocks.map((saved) => {
            const b = drag?.id === saved.id ? drag.now : saved
            const r = gridRect(b, W, H)
            const on = picked === b.id
            const bad = drag?.id === b.id && !drag.ok
            return (
              <div key={b.id} onPointerDown={(e) => start(e, saved, false)} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}
                tabIndex={0} role="button" aria-label={t('{name}: column {c}, row {r}, {w} wide, {h} tall', { name: blockName(b.id, cfg), c: b.c, r: b.r, w: b.w, h: b.h })}
                onFocus={() => setPicked(b.id)} onKeyDown={(e) => key(e, saved)}
                style={{ position: 'absolute', left: r.left, top: r.top, width: r.width, height: r.height, cursor: drag ? 'grabbing' : 'grab', zIndex: on ? 2 : 1,
                  outline: bad ? '3px solid #E5484D' : on ? `3px solid ${cfg.accent}` : '1px dashed rgba(240,235,229,0.5)', outlineOffset: 2, borderRadius: 10, opacity: bad ? 0.6 : 1 }}>
                <div style={{ width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'none' }}><GridFace b={b} w={r.width} h={r.height} cfg={cfg} apps={apps} /></div>
                {on && (
                  <div onPointerDown={(e) => start(e, saved, true)} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} title={t('Resize')}
                    style={{ position: 'absolute', right: -6, bottom: -6, width: 22, height: 22, borderRadius: 6, background: bad ? '#E5484D' : cfg.accent, cursor: 'nwse-resize' }} />
                )}
              </div>
            )
          })}
        </div>
      </div>
      <p className="small" style={{ margin: '8px 0 12px', minHeight: 18 }}>
        {sel ? t('{name}: column {c}, row {r}, {w} wide, {h} tall', { name: blockName(sel.id, cfg), c: sel.c, r: sel.r, w: sel.w, h: sel.h }) : <span className="muted">{t('Pick a block to see where it is.')}</span>}
      </p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        {/* A row block is offered once the row exists: rows are made under Rows, in the Apps tab. */}
        {GRID_IDS.filter((id) => { const i = gridRowIndex(id); return i === null || !!cfg.rows[i]?.name.trim() || blocks.some((b) => b.id === id) }).map((id) => {
          const placed = blocks.some((b) => b.id === id)
          const room = placed || gridPlace(blocks, id) !== null
          return (
            <button key={id} className={`btn ${placed ? '' : 'ghost'}`} disabled={!room} title={room ? undefined : t('No room. Move or shrink a block first.')}
              onClick={() => (placed ? onChange(blocks.filter((b) => b.id !== id)) : add(id))}>
              {placed ? t('Take off: {name}', { name: blockName(id, cfg) }) : t('Add: {name}', { name: blockName(id, cfg) })}
            </button>
          )
        })}
      </div>
    </div>
  )
}
