import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { DesignDocument, DesignNode, DesignPaint, DesignTextNode } from '@shared/design/schema'
import { createEmptyDesignDocument } from '@shared/design/schema'
import type { ScreenProps } from '../App'
import { errorText } from '../components/ui'

type DragState = { id: string; pointerX: number; pointerY: number; x: number; y: number; width: number; height: number }

const makeId = (): string => `node-${Math.random().toString(36).slice(2, 9)}`
const base = (id: string, name: string, type: DesignNode['type'], x: number, y: number, width: number, height: number) => ({
  id, name, type, visible: true, locked: false,
  transform: { x, y, width, height, rotation: 0, opacity: 1, zIndex: 1 }
})

function paintColor(paint?: DesignPaint): string {
  return paint?.kind === 'solid' ? paint.color : '#FFFFFF'
}

function paintStyle(paint: DesignPaint): CSSProperties {
  if (paint.kind === 'solid') return { backgroundColor: paint.color }
  if (paint.kind === 'linear-gradient') return { backgroundImage: `linear-gradient(${paint.angle}deg, ${paint.stops.map(s => s.color).join(', ')})` }
  return { backgroundImage: `radial-gradient(circle, ${paint.stops.map(s => s.color).join(', ')})` }
}

function nodeStyle(node: DesignNode): CSSProperties {
  const t = node.transform
  const style: CSSProperties = {
    position: 'absolute', left: `${t.x / 1920 * 100}%`, top: `${t.y / 1080 * 100}%`,
    width: `${t.width / 1920 * 100}%`, height: `${t.height / 1080 * 100}%`,
    opacity: t.opacity, zIndex: t.zIndex, transform: `rotate(${t.rotation}deg)`,
    boxSizing: 'border-box', overflow: 'hidden', cursor: node.locked ? 'default' : 'move',
    outline: 'none'
  }
  if (node.fill?.kind === 'solid') style.background = node.fill.color
  if (node.fill?.kind === 'linear-gradient') style.background = `linear-gradient(${node.fill.angle}deg, ${node.fill.stops.map(s => s.color).join(', ')})`
  if (node.fill?.kind === 'radial-gradient') style.background = `radial-gradient(circle, ${node.fill.stops.map(s => s.color).join(', ')})`
  if (node.effects?.cornerRadius) style.borderRadius = node.effects.cornerRadius
  if (node.effects?.border) style.border = `${node.effects.border.width}px solid ${node.effects.border.color}`
  if (node.type === 'shape' && node.shape === 'ellipse') style.borderRadius = '50%'
  return style
}

export function DesignStudio({ status }: ScreenProps): ReactNode {
  const [document, setDocument] = useState<DesignDocument | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const selected = useMemo(() => document?.nodes.find(n => n.id === selectedId) ?? null, [document, selectedId])

  useEffect(() => {
    let stale = false
    setLoading(true)
    window.cytv.readDesignDocument().then(saved => {
      if (stale) return
      setDocument(saved ?? createEmptyDesignDocument())
      setSelectedId(saved?.nodes[0]?.id ?? null)
      setMessage(saved ? 'Loaded from TV' : 'New design. Add an element to begin.')
    }).catch(e => { if (!stale) setMessage(errorText(e)) }).finally(() => { if (!stale) setLoading(false) })
    return () => { stale = true }
  }, [status.host])

  function updateNode(id: string, update: (node: DesignNode) => DesignNode): void {
    setDocument(current => current ? { ...current, updatedAt: new Date().toISOString(), nodes: current.nodes.map(n => n.id === id ? update(n) : n) } : current)
    setMessage('Unsaved changes')
  }

  function addNode(type: 'text' | 'shape' | 'container' | 'progress'): void {
    const id = makeId()
    const transform = base(id, type[0].toUpperCase() + type.slice(1), type, 160 + (document?.nodes.length ?? 0) * 28, 140 + (document?.nodes.length ?? 0) * 24, type === 'text' ? 520 : 300, type === 'text' ? 100 : 180)
    let node: DesignNode
    if (type === 'text') {
      node = { ...transform, type: 'text', text: 'Your text', typography: { fontFamily: 'default', fontSize: 64, fontWeight: 700, color: '#FFFFFF', letterSpacing: 0, lineHeight: 1, textAlign: 'start' } } as DesignTextNode
    } else if (type === 'shape') {
      node = { ...transform, type: 'shape', shape: 'rounded-rectangle', fill: { kind: 'solid', color: '#6C63FF' }, effects: { cornerRadius: 24 } }
    } else if (type === 'container') {
      node = { ...transform, type: 'container', children: [], clipContent: false, layout: 'free', gap: 0, fill: { kind: 'solid', color: '#FFFFFF22' }, effects: { cornerRadius: 24, border: { color: '#FFFFFF55', width: 1, opacity: 1 } } }
    } else {
      node = { ...transform, type: 'progress', value: 0.65, trackColor: '#55FFFFFF', progressColor: '#FFFFFFFF' }
    }
    setDocument(current => current ? { ...current, nodes: [...current.nodes, node], updatedAt: new Date().toISOString() } : current)
    setSelectedId(id)
    setMessage('Unsaved changes')
  }

  function startDrag(event: PointerEvent<HTMLDivElement>, node: DesignNode): void {
    if (node.locked || event.button !== 0 || !canvas.current) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const next = { id: node.id, pointerX: event.clientX, pointerY: event.clientY, x: node.transform.x, y: node.transform.y, width: node.transform.width, height: node.transform.height }
    dragRef.current = next
    setSelectedId(node.id)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>): void {
    const active = dragRef.current
    const rect = canvas.current?.getBoundingClientRect()
    if (!active || !rect) return
    const x = active.x + (event.clientX - active.pointerX) * 1920 / rect.width
    const y = active.y + (event.clientY - active.pointerY) * 1080 / rect.height
    updateNode(active.id, n => ({ ...n, transform: { ...n.transform, x: Math.max(0, Math.min(1920 - n.transform.width, x)), y: Math.max(0, Math.min(1080 - n.transform.height, y)) } }))
  }

  function stopDrag(): void { dragRef.current = null }

  async function save(): Promise<void> {
    if (!document) return
    setSaving(true); setMessage(null)
    try {
      await window.cytv.setDesignDocument(document)
      setMessage('Saved to TV')
    } catch (e) { setMessage(errorText(e)) } finally { setSaving(false) }
  }

  function field(label: string, value: number, onChange: (value: number) => void): ReactNode {
    return <label className="studio-field"><span>{label}</span><input type="number" value={Number(value.toFixed(2))} onChange={e => onChange(Number(e.target.value) || 0)} /></label>
  }

  if (loading) return <div className="screen"><p>Loading Studio document…</p></div>
  if (!document) return <div className="screen"><h1>CleanMyTV Studio</h1><p>{message ?? 'Could not load the Studio document.'}</p></div>

  return (
    <div className="screen studio-screen">
      <header className="studio-heading">
        <div><h1>Studio</h1><p className="muted">A separate design document for your TV. Your existing Home settings stay untouched.</p></div>
        <div className="studio-actions"><span className="studio-save-state">{message}</span><button className="primary" onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : 'Save to TV'}</button></div>
      </header>
      <div className="studio-workspace">
        <aside className="studio-panel studio-layers">
          <div className="studio-panel-head"><strong>Layers</strong><span>{document.nodes.length}</span></div>
          <div className="studio-add">
            <button onClick={() => addNode('text')}>+ Text</button><button onClick={() => addNode('shape')}>+ Shape</button>
            <button onClick={() => addNode('container')}>+ Frame</button><button onClick={() => addNode('progress')}>+ Progress</button>
          </div>
          <div className="studio-layer-list">
            {[...document.nodes].reverse().map(node => <button key={node.id} className={node.id === selectedId ? 'selected' : ''} onClick={() => setSelectedId(node.id)}>
              <span className="studio-layer-dot" style={{ background: paintColor(node.fill) }} />
              <span>{node.name}</span><small>{node.visible ? node.type : "hidden"}{node.locked ? " · locked" : ""}</small>
            </button>)}
          </div>
          <button className="studio-delete" disabled={!selected} onClick={() => { if (!selected) return; setDocument(d => d ? { ...d, nodes: d.nodes.filter(n => n.id !== selected.id) } : d); setSelectedId(null); setMessage('Unsaved changes') }}>Delete selected</button>
        </aside>
        <section className="studio-canvas-wrap">
          <div className="studio-canvas-toolbar"><span>TV canvas</span><span>1920 × 1080 · 16:9</span></div>
          <div className="studio-canvas-stage">
            <div ref={canvas} className="studio-canvas" style={paintStyle(document.background)} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag}>
              {document.nodes.filter(n => n.visible).map(node => <div key={node.id} className={`studio-node${node.id === selectedId ? ' active' : ''}`} style={nodeStyle(node)} onPointerDown={e => startDrag(e, node)} onPointerMove={moveDrag} onPointerUp={stopDrag} onClick={e => { e.stopPropagation(); setSelectedId(node.id) }}>
                {node.type === 'text' ? <span style={{ color: node.typography.color, fontSize: `${node.typography.fontSize / 1080 * 100}cqh`, fontWeight: node.typography.fontWeight, textAlign: node.typography.textAlign }}>{node.text}</span> : node.type === 'progress' ? <div className="studio-progress"><i style={{ width: `${node.value * 100}%` }} /></div> : null}
              </div>)}
              {document.nodes.length === 0 && <div className="studio-empty">Add an element from the left panel</div>}
            </div>
          </div>
          <div className="studio-canvas-foot">Drag elements to position them. Select a layer to edit its properties.</div>
        </section>
        <aside className="studio-panel studio-inspector">
          <div className="studio-panel-head"><strong>Properties</strong><span>{selected?.type ?? '—'}</span></div>
          {selected ? <>
            <label className="studio-field"><span>Name</span><input value={selected.name} onChange={e => updateNode(selected.id, n => ({ ...n, name: e.target.value }))} /></label>
            <div className="studio-property-group"><b>Layer</b>
              <div className="studio-checks">
                <label><input type="checkbox" checked={selected.visible} onChange={e => updateNode(selected.id, n => ({ ...n, visible: e.target.checked }))} /> Visible</label>
                <label><input type="checkbox" checked={selected.locked} onChange={e => updateNode(selected.id, n => ({ ...n, locked: e.target.checked }))} /> Locked</label>
              </div>
              {field('Z-index', selected.transform.zIndex, v => updateNode(selected.id, n => ({ ...n, transform: { ...n.transform, zIndex: v } })))}
            </div>
            <div className="studio-property-group"><b>Position</b><div className="studio-fields-grid">
              {field('X', selected.transform.x, v => updateNode(selected.id, n => ({ ...n, transform: { ...n.transform, x: v } })))}
              {field('Y', selected.transform.y, v => updateNode(selected.id, n => ({ ...n, transform: { ...n.transform, y: v } })))}
              {field('Width', selected.transform.width, v => updateNode(selected.id, n => ({ ...n, transform: { ...n.transform, width: Math.max(1, v) } })))}
              {field('Height', selected.transform.height, v => updateNode(selected.id, n => ({ ...n, transform: { ...n.transform, height: Math.max(1, v) } })))}
            </div></div>
            <div className="studio-property-group"><b>Appearance</b>
              {field('Rotation', selected.transform.rotation, v => updateNode(selected.id, n => ({ ...n, transform: { ...n.transform, rotation: v } })))}
              <label className="studio-field"><span>Opacity</span><input type="range" min="0" max="1" step="0.01" value={selected.transform.opacity} onChange={e => updateNode(selected.id, n => ({ ...n, transform: { ...n.transform, opacity: Number(e.target.value) } }))} /></label>
              <label className="studio-field"><span>Fill</span><input type="color" value={paintColor(selected.fill)} onChange={e => updateNode(selected.id, n => ({ ...n, fill: { kind: 'solid', color: e.target.value } }))} /></label>
            </div>
            {(selected.type === 'shape' || selected.type === 'container') && <div className="studio-property-group"><b>Shape & border</b>
              {field('Corner radius', selected.effects?.cornerRadius ?? 0, v => updateNode(selected.id, n => ({ ...n, effects: { ...(n.effects ?? { cornerRadius: 0 }), cornerRadius: Math.max(0, v) } })))}
              {field('Border width', selected.effects?.border?.width ?? 0, v => updateNode(selected.id, n => ({ ...n, effects: { ...(n.effects ?? { cornerRadius: 0 }), border: { color: n.effects?.border?.color ?? '#FFFFFF', width: Math.max(0, v), opacity: n.effects?.border?.opacity ?? 1 } } })))}
              <label className="studio-field"><span>Border colour</span><input type="color" value={(selected.effects?.border?.color ?? '#FFFFFF').slice(0, 7)} onChange={e => updateNode(selected.id, n => ({ ...n, effects: { ...(n.effects ?? { cornerRadius: 0 }), border: { color: e.target.value, width: n.effects?.border?.width ?? 1, opacity: n.effects?.border?.opacity ?? 1 } } }))} /></label>
            </div>}
            {selected.type === 'text' && <div className="studio-property-group"><b>Typography</b>
              <label className="studio-field"><span>Text</span><textarea rows={3} value={selected.text} onChange={e => updateNode(selected.id, n => n.type === 'text' ? { ...n, text: e.target.value } : n)} /></label>
              {field('Font size', selected.typography.fontSize, v => updateNode(selected.id, n => n.type === 'text' ? { ...n, typography: { ...n.typography, fontSize: Math.max(1, v) } } : n))}
              <label className="studio-field"><span>Text colour</span><input type="color" value={selected.typography.color.slice(0, 7)} onChange={e => updateNode(selected.id, n => n.type === 'text' ? { ...n, typography: { ...n.typography, color: e.target.value } } : n)} /></label>
            </div>}
          </> : <p className="muted">Select a layer on the canvas or in the layer list.</p>}
        </aside>
      </div>
    </div>
  )
}
