import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { ConnStatus, HomeStatus, KnownTv, UpdateInfo } from '@shared/api'
import { Jump, MOD_KEY, type JumpItem } from './components/Jump'
import { LogDrawer } from './components/LogDrawer'
import { NotConnected, errorText } from './components/ui'
import { SidebarTvs, TvThumb } from './components/TvPicker'
import { thumbnail } from './lib/image'
import Guided from './screens/Guided'
import { Setup } from './screens/Setup'
import { Debloat } from './screens/Debloat'
import { HomeLauncher } from './screens/HomeLauncher'
import { DesignStudio } from './screens/DesignStudio'
import { Extras } from './screens/Extras'
import { Sideload } from './screens/Sideload'
import { Finish } from './screens/Finish'
import { LANGUAGES } from '@shared/i18n'
import { langChoice, setLangChoice, t, type LangChoice } from './lib/i18n'
import { version } from '../../../package.json'

const REPO_URL = 'https://github.com/wingedpanther/cleanmytv'
const COFFEE_URL = 'https://buymeacoffee.com/wingedpanther'

export type StepId = 'guided' | 'setup' | 'debloat' | 'home' | 'studio' | 'extras' | 'sideload' | 'finish'

const STEPS: { id: StepId; label: string; sub: string; needsTv: boolean }[] = [
  // The guided one-button run (#9): composes the same IPC the step screens
  // use, so first-time owners get one path while every step stays reachable.
  { id: 'guided', label: t('Clean & launch'), sub: t('One button, every step'), needsTv: true },
  { id: 'setup', label: t('Setup'), sub: t('Check and connect'), needsTv: false },
  { id: 'debloat', label: t('Clean up'), sub: t('Turn off the bloat'), needsTv: true },
  { id: 'home', label: t('Home screen'), sub: t('Install and customise'), needsTv: true },
  { id: 'studio', label: 'Studio', sub: 'Visual design editor', needsTv: true },
  { id: 'extras', label: t('TV extras'), sub: t('DNS, animations, remote'), needsTv: true },
  { id: 'sideload', label: t('Install an app'), sub: t('From an .apk file'), needsTv: true },
  { id: 'finish', label: t('Finish'), sub: t('Close the debug port'), needsTv: false }
]

export interface ScreenProps {
  status: ConnStatus
  go: (step: StepId) => void
  markDone: (step: StepId) => void
  /** TVs used before, most recent first. */
  tvs: KnownTv[]
  refreshTvs: () => void
  /** The Home screen step passes on each status it reads, so the sidebar's update note goes after an update. */
  homeSeen: (hs: HomeStatus) => void
}

// What ⌘K finds. "home:<tab>" opens that tab of the Home screen step. The keywords stay English, so an
// English word finds a setting in either language.
const SETUP = t('Setup')
const CLEAN_UP = t('Clean up')
const EXTRAS = t('TV extras')
const HOME = t('Home screen')
const JUMP_ITEMS: JumpItem[] = [
  ...STEPS.map((s) => ({ id: `step:${s.id}`, title: s.label, where: t('Step'), words: s.sub.toLowerCase() })),
  { id: 'step:setup', title: t('Pair with a code'), where: SETUP, words: 'connect wireless debugging adb ip' },
  { id: 'step:debloat', title: t('Restore'), where: CLEAN_UP, words: 'undo put back packages' },
  { id: 'step:debloat', title: t('Add a package'), where: CLEAN_UP, words: 'package app missing list' },
  { id: 'step:extras', title: t('Animation speed'), where: EXTRAS, words: 'animations faster' },
  { id: 'step:extras', title: t('Block ads inside apps'), where: EXTRAS, words: 'dns private ad blocking adguard' },
  { id: 'step:extras', title: t('Match frame rate'), where: EXTRAS, words: 'refresh rate fps hz 24p judder film' },
  { id: 'step:extras', title: t('Remote'), where: EXTRAS, words: 'buttons keys' },
  { id: 'step:extras', title: t('Storage'), where: EXTRAS, words: 'space disk free' },
  { id: 'step:finish', title: t('Restart check'), where: t('Finish'), words: 'reboot' },
  { id: 'home:overview', title: t('Install or update CleanMyTV Home'), where: HOME, words: 'launcher stock give back' },
  { id: 'step:studio', title: 'CleanMyTV Studio', where: t('Step'), words: 'visual design canvas layers typography gradients layout' },
  { id: 'home:layout', title: t('Layout'), where: HOME, words: 'sections quick settings sizes clock greeting idle screensaver' },
  { id: 'home:layout', title: t('Continue watching'), where: HOME, words: 'watch next resume films episodes series progress' },
  { id: 'home:apps', title: t('Apps, rows & folders'), where: HOME, words: 'dock order hide rename folder row' },
  { id: 'home:look', title: t('Look & wallpaper'), where: HOME, words: 'themes accent colour color focus app icons tile shape wallpaper sunrise picture' },
  { id: 'home:widgets', title: t('Widgets'), where: HOME, words: 'weather' },
  { id: 'home:music', title: t('Music bars'), where: HOME, words: 'visualiser style size' },
  { id: 'home:buttons', title: t('Remote buttons'), where: HOME, words: 'button jobs shortcut key press' },
  { id: 'home:lock', title: t('App lock'), where: HOME, words: 'pin password lock apps' }
].map((it, i) => ({ ...it, id: `${it.id}#${i}` }))

// A fresh snapshot for the sidebar and the TV list when the last one is older than this.
const THUMB_MAX_AGE = 6 * 3600_000

export default function App(): ReactNode {
  const [step, setStep] = useState<StepId>(() => {
    const h = location.hash.slice(1)
    return STEPS.some((s) => s.id === h) ? (h as StepId) : 'setup'
  })
  const [status, setStatus] = useState<ConnStatus>({ state: 'idle' })
  const [done, setDone] = useState<Set<StepId>>(new Set())
  const [tvs, setTvs] = useState<KnownTv[]>([])
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  // The TV runs an older CleanMyTV Home than this app carries.
  const [homeBehind, setHomeBehind] = useState(false)
  /** How many packages Clean up switched off are on again, for a note under that step. */
  const [cameBack, setCameBack] = useState(0)
  const [jumping, setJumping] = useState(false)
  // The TV name opens the TV list, with a way to add another (#155).
  const [tvMenu, setTvMenu] = useState(false)
  /** A Home tab asked for from ⌘K; n changes each time, so the same tab can be asked for twice. */
  const [homeTab, setHomeTab] = useState<{ tab: string; n: number } | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setJumping((j) => !j)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function jump(id: string): void {
    setJumping(false)
    const [kind, rest] = id.split('#')[0].split(':')
    if (kind === 'home') {
      setStep('home')
      setHomeTab((t) => ({ tab: rest, n: (t?.n ?? 0) + 1 }))
    } else setStep(rest as StepId)
  }

  useEffect(() => {
    window.cytv.checkUpdate().then(setUpdate, () => null)
  }, [])

  const refreshTvs = useCallback(() => {
    window.cytv.knownTvs().then(setTvs, () => null)
  }, [])
  useEffect(() => {
    refreshTvs()
  }, [refreshTvs])

  // On connecting: refresh the TV list and, if its snapshot is missing or old, take a new one quietly.
  useEffect(() => {
    if (status.state !== 'connected' || !status.host) return
    const host = status.host
    let stale = false
    window.cytv.knownTvs().then(async (list) => {
      setTvs(list)
      const tv = list.find((t) => t.host === host)
      if (!tv || (tv.thumb && Date.now() - (tv.thumbAt ?? 0) < THUMB_MAX_AGE)) return
      const shot = await window.cytv.thumbShot().catch(() => null)
      if (!shot || stale) return
      setTvs(await window.cytv.saveTvThumb(host, await thumbnail(shot)))
    }).catch(() => null)
    return () => { stale = true }
  }, [status.state, status.host])

  // Another TV: the ticks in the sidebar were for the one before.
  const lastTv = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (status.state !== 'connected' || !status.host) return
    if (lastTv.current && lastTv.current !== status.host) setDone(new Set())
    lastTv.current = status.host
  }, [status.state, status.host])

  function homeSeen(hs: HomeStatus): void {
    setHomeBehind(hs.installed && !!hs.bundledVersion && hs.versionName !== hs.bundledVersion)
  }

  // Checked again on every step change, so the note goes once the Home screen step has updated the TV.
  useEffect(() => {
    if (status.state !== 'connected') return setHomeBehind(false)
    let stale = false
    window.cytv.homeStatus().then((hs) => { if (!stale) homeSeen(hs) }, () => null)
    return () => { stale = true }
  }, [status.state, status.host, step])

  // Checked on connecting and on every step change, so the note goes once Clean up has switched them off.
  useEffect(() => {
    if (status.state !== 'connected') return setCameBack(0)
    let stale = false
    window.cytv.cameBack().then((b) => { if (!stale) setCameBack(b.reduce((n, x) => n + x.packages.length, 0)) }, () => null)
    return () => { stale = true }
  }, [status.state, status.host, step])
  // Clean up checks again after switching them off or keeping them on.
  useEffect(() => {
    const on = (e: Event): void => setCameBack(Number((e as CustomEvent<number>).detail) || 0)
    window.addEventListener('cytv:cameback', on)
    return () => window.removeEventListener('cytv:cameback', on)
  }, [])

  useEffect(() => {
    // Coming back later to change the wallpaper or the order: reconnect to the last TV by itself.
    window.cytv.status().then((s) => {
      setStatus(s)
      if (s.state !== 'idle') return
      window.cytv.reconnect().then(async (r) => {
        if (r?.state !== 'connected') return
        // A TV that already runs the clean launcher is here to be customised: open that step.
        // A TV that already runs CleanMyTV Home is here to be customised: open that step.
        const hs = await window.cytv.homeStatus().catch(() => null)
        if (hs?.isHome) {
          setDone((prev) => new Set(prev).add('home'))
          setStep((cur) => (cur === 'setup' ? 'home' : cur))
        }
      }).catch(() => null)
    })
    return window.cytv.onStatus(setStatus)
  }, [])

  const connected = status.state === 'connected'
  // A TV that was connected and dropped off (Wi-Fi blip, standby) is tried again by itself, after 3, 6 and 12
  // seconds, before the owner has to do anything (D8).
  // Only the TV that was connected: not an address just typed in Setup.
  const wasConnected = useRef<string | null>(null)
  const retries = useRef(0)
  useEffect(() => {
    if (status.state === 'connected') { wasConnected.current = status.host ?? null; retries.current = 0 }
    if (status.state === 'idle') wasConnected.current = null
    if (status.state !== 'error' || !status.host || wasConnected.current !== status.host || retries.current >= 3) return
    const host = status.host
    const id = setTimeout(() => { retries.current++; void window.cytv.connect(host).catch(() => null) }, 3000 * 2 ** retries.current)
    return () => clearTimeout(id)
  }, [status])
  const markDone = (s: StepId): void => setDone((prev) => new Set(prev).add(s))
  const props: ScreenProps = { status, go: setStep, markDone, tvs, refreshTvs, homeSeen }
  const steps = STEPS
  const current = steps.find((s) => s.id === step) ?? STEPS[1]
  const currentTv = connected ? tvs.find((t) => t.host === status.host) : undefined

  let screen: ReactNode
  if (current.needsTv && !connected) screen = <NotConnected status={status} onGo={() => setStep('setup')} />
  else if (current.id === 'guided') screen = <Guided {...props} />
  else if (current.id === 'setup') screen = <Setup {...props} />
  else if (current.id === 'debloat') screen = <Debloat {...props} />
  else if (current.id === 'home') screen = <HomeLauncher {...props} openTab={homeTab} />
  else if (current.id === 'studio') screen = <DesignStudio {...props} />
  else if (current.id === 'extras') screen = <Extras {...props} />
  else if (current.id === 'sideload') screen = <Sideload {...props} />
  else screen = <Finish {...props} />

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark" aria-hidden />
          <span className="brand-name">CleanMyTV</span>
        </div>
        {currentTv?.thumb && (
          <button className="sidebar-tv" onClick={() => setStep('setup')} title={t('This TV. Open Setup to switch TVs.')} style={{ all: 'unset', cursor: 'pointer', display: 'block', marginBottom: 10 }}>
            <TvThumb tv={currentTv} />
          </button>
        )}
        <ConnPill status={status} open={tvMenu} onToggle={() => setTvMenu((o) => !o)} />
        <SidebarTvs
          tvs={tvs}
          status={status}
          open={tvMenu}
          onChange={() => { setTvMenu(false); refreshTvs() }}
          onNeedsSetup={() => setStep('setup')}
          onAdd={() => { setTvMenu(false); setStep('setup'); void window.cytv.disconnect() }}
        />
        <button className="jump-btn" onClick={() => setJumping(true)}>
          <span>{t('Find a setting')}</span>
          <kbd>{MOD_KEY}K</kbd>
        </button>
        <nav>
          <ol className="steps">
            {steps.map((s, i) => {
              const isDone = s.id === 'setup' ? connected : s.id === 'guided' ? done.has('debloat') && done.has('home') : done.has(s.id)
              return (
                <li key={s.id}>
                  <button
                    className={`step${s.id === step ? ' active' : ''}${isDone ? ' done' : ''}`}
                    onClick={() => setStep(s.id)}
                    aria-current={s.id === step ? 'step' : undefined}
                  >
                    <span className="step-num">{isDone ? '✓' : i + 1}</span>
                    <span className="step-label">
                      {s.label}
                      {(() => {
                        const notice = s.id === 'home' && connected && homeBehind
                          ? t('Update ready for this TV')
                          : s.id === 'debloat' && connected && cameBack > 0
                            ? t('{n} {n|app|apps} came back on', { n: cameBack })
                            : null
                        // A narrow window hides the usual sub-lines; a notice stays (D20).
                        return <span className={`step-sub${notice ? ' notice-sub' : ''}`}>{notice ?? s.sub}</span>
                      })()}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
        <div className="sidebar-foot">
          {update?.available ? <UpdateNote update={update} /> : <UpdateCheck onNewer={setUpdate} />}
          {t("Nothing is uninstalled. Every change can be undone from this app or the TV's Settings → Apps.")}
          <LanguagePick onPick={(c) => {
            // The window reloads in the new language and opens this step again.
            location.hash = step
            setLangChoice(c)
          }} />
          <a className="gh-link" href={REPO_URL} target="_blank" rel="noreferrer" title={t('Source, releases and issues on GitHub')}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            <span>wingedpanther/cleanmytv</span>
          </a>
          <div className="gh-ver">CleanMyTV v{version} · MIT</div>
          <a className="coffee-link" href={COFFEE_URL} target="_blank" rel="noreferrer">{t('Buy me a coffee')}</a>
        </div>
      </aside>
      <main className="main">
        {/* Keyed by the TV, so a switch starts each step afresh instead of showing the last TV's state. */}
        <div className="content" key={current.needsTv ? status.host : 'any'}>{screen}</div>
        <LogDrawer />
      </main>
      {jumping && <Jump items={JUMP_ITEMS} onPick={jump} onClose={() => setJumping(false)} />}
    </div>
  )
}

/** The TV this app talks to. Once connected it is a button: it opens the TV list, to switch or add one (#155). */
function ConnPill({ status, open, onToggle }: { status: ConnStatus; open: boolean; onToggle: () => void }): ReactNode {
  const p = status.probe
  const [dot, text] =
    status.state === 'connected'
      ? ['ok', p ? `${p.manufacturer} ${p.model}` : status.host ?? t('Connected')]
      : status.state === 'connecting'
        ? ['busy', status.host ? t('Connecting to {host}', { host: status.host }) : t('Connecting to the TV')]
        : status.state === 'waiting-auth'
          ? ['busy', t('Waiting for Allow on the TV')]
          : status.state === 'error'
            ? ['err', t('Not connected')]
            : ['idle', t('No TV connected')]
  if (status.state !== 'connected') {
    return (
      <div className="conn-pill" title={status.error ?? status.host}>
        <span className={`dot ${dot}`} />
        <span className="conn-name">{text}</span>
      </div>
    )
  }
  return (
    <button className="conn-pill as-button" aria-expanded={open} onClick={onToggle} title={t('Switch TV, or add another')}>
      <span className={`dot ${dot}`} />
      <span className="conn-name">{text}</span>
      <span className={`conn-chev${open ? ' up' : ''}`} aria-hidden />
    </button>
  )
}

/** Asks GitHub now, past the cache: says this is the latest version, or hands a newer one to UpdateNote. */
function UpdateCheck({ onNewer }: { onNewer: (u: UpdateInfo) => void }): ReactNode {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  async function check(): Promise<void> {
    setBusy(true)
    setNote(null)
    try {
      const u = await window.cytv.checkUpdate(true)
      if (u.available) onNewer(u)
      else setNote(u.failed ? t("Couldn't reach GitHub. Try again later.") : t('You have the latest version, {v}.', { v: u.current }))
    } catch (e) {
      setNote(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="update-check">
      <button className="update-check-btn" disabled={busy} onClick={() => void check()}>
        {busy ? t('Checking…') : t('Check for updates')}
      </button>
      {note && <span className="update-state" role="status">{note}</span>}
    </div>
  )
}

/**
 * A newer CleanMyTV: download it, check it and install it from here (#93). Builds that can't update
 * themselves link to the release page as before.
 */
function UpdateNote({ update }: { update: UpdateInfo }): ReactNode {
  const [phase, setPhase] = useState<'idle' | 'downloading' | 'ready' | 'installing'>('idle')
  const [pct, setPct] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => window.cytv.onProgress((p) => {
    if (p.tool === 'update' && p.total) setPct(Math.floor((p.received / p.total) * 100))
  }), [])

  async function step(next: 'downloading' | 'installing', call: () => Promise<{ ok: boolean; summary: string }>, after: 'idle' | 'ready'): Promise<void> {
    setPhase(next)
    setNote(null)
    try {
      const r = await call()
      setNote(r.ok && next === 'downloading' ? null : r.summary)
      setPhase(r.ok ? after : next === 'installing' ? 'ready' : 'idle')
    } catch (e) {
      setNote(errorText(e))
      setPhase(next === 'installing' ? 'ready' : 'idle')
    }
  }

  if (!update.canInstall) {
    return (
      <a className="update-link" href={update.url} target="_blank" rel="noreferrer">
        {t('Version {v} is out. Download it', { v: update.latest ?? '' })}
      </a>
    )
  }
  return (
    <div className="update-note">
      <span>
        <b>{t('Version {v} is out.', { v: update.latest ?? '' })}</b>{' '}
        <a href={update.url} target="_blank" rel="noreferrer">{t("What's new")}</a>
      </span>
      {phase === 'idle' && <button className="update-btn" onClick={() => void step('downloading', () => window.cytv.downloadUpdate(), 'ready')}>{t('Update now')}</button>}
      {phase === 'downloading' && <span className="update-state">{t('Downloading… {pct}%', { pct })}</span>}
      {phase === 'ready' && (
        <button className="update-btn" onClick={() => void step('installing', () => window.cytv.installUpdate(), 'ready')}>{t('Restart and update')}</button>
      )}
      {phase === 'installing' && <span className="update-state">{t('Installing…')}</span>}
      {note && <span className="update-state">{note}</span>}
    </div>
  )
}

/** Auto follows the computer's language. A change reloads the window. */
function LanguagePick({ onPick }: { onPick: (c: LangChoice) => void }): ReactNode {
  return (
    <label className="lang-pick">
      <span>{t('Language')}</span>
      <select value={langChoice()} onChange={(e) => onPick(e.target.value as LangChoice)}>
        <option value="auto">{t('Auto')}</option>
        {Object.entries(LANGUAGES).map(([code, l]) => (
          <option key={code} value={code}>
            {l.name}
          </option>
        ))}
      </select>
    </label>
  )
}
