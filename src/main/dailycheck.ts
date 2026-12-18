// Once a day, each TV this app knows: are apps it switched off on again? A system update often turns them back
// on. The check runs while the app is open or left running with its window closed, and tells the owner with a
// notification. It never changes the TV: switching them off again stays a button in Clean up.
import type { ConnStatus, KnownTv } from '@shared/api'

export const DAY = 24 * 60 * 60 * 1000
/** How often the app looks for a TV that is due. A TV that's off or away is tried again then. */
export const EVERY = 60 * 60 * 1000

export interface DailyState {
  /** When each TV was last checked, by tvKey. */
  checked: Record<string, number>
  /** What each TV had back on when the owner was last told, so the same apps aren't announced daily. */
  told: Record<string, string[]>
  /**
   * TVs that asked for Allow when the check connected: the prompt pops up on the TV, so the check leaves
   * them alone until the owner connects to them from the app again.
   */
  skip: string[]
}

export const emptyState = (): DailyState => ({ checked: {}, told: {}, skip: [] })

/** One name per TV that survives a new address: its id, else device and model, else the address. */
export const tvKey = (tv: Pick<KnownTv, 'host' | 'id' | 'device' | 'model'>): string =>
  tv.id ? `id:${tv.id}` : tv.device ? `dev:${tv.device}/${tv.model ?? ''}` : `host:${tv.host}`

export interface DailyDeps {
  tvs(): KnownTv[]
  status(): ConnStatus
  /** Connects to this TV the way the app reconnects: only if the same TV answers at its address. */
  connect(tv: KnownTv): Promise<ConnStatus | null>
  disconnect(): void
  /** The connected TV's packages this app switched off that are on again. */
  cameBack(): Promise<string[]>
  /** True while the TV must be left alone: a job is running, or the window is open and not on this TV. */
  busy(tv: KnownTv, ours: boolean): boolean
  notify(tv: KnownTv, pkgs: string[]): void
  load(): DailyState
  save(s: DailyState): void
}

const sameHost = (s: ConnStatus, tv: KnownTv): boolean => s.state === 'connected' && s.host === tv.host

/** The TVs due a check at [now]: not checked in the last day, and not waiting on Allow. */
export function due(tvs: KnownTv[], state: DailyState, now: number): KnownTv[] {
  return tvs.filter((tv) => !state.skip.includes(tvKey(tv)) && now - (state.checked[tvKey(tv)] ?? 0) >= DAY)
}

/** Whether these apps are news: one or more the owner wasn't told about last time. */
export const isNews = (back: string[], told: string[] = []): boolean => back.some((p) => !told.includes(p))

/** Checks every TV that is due, one at a time. Returns the keys of the TVs it checked. */
export async function runOnce(d: DailyDeps, now = Date.now()): Promise<string[]> {
  const state = d.load()
  const done: string[] = []
  for (const tv of due(d.tvs(), state, now)) {
    const key = tvKey(tv)
    const ours = sameHost(d.status(), tv)
    if (d.busy(tv, ours)) continue
    // Connected to another TV: that connection is the owner's, so this one waits for a later round.
    if (!ours && d.status().state === 'connected') continue
    let opened = false
    try {
      if (!ours) {
        const s = await d.connect(tv)
        opened = s?.state === 'connected' || s?.state === 'waiting-auth'
        if (s?.state === 'waiting-auth' || s?.needsPairing) {
          state.skip = [...new Set([...state.skip, key])]
          continue
        }
        if (s?.state !== 'connected') continue
      }
      const back = await d.cameBack()
      state.checked[key] = now
      if (back.length && isNews(back, state.told[key])) d.notify(tv, back)
      state.told[key] = back
      done.push(key)
    } catch {
      // The TV went away mid-check: try again next round.
    } finally {
      if (opened) d.disconnect()
    }
  }
  d.save(state)
  return done
}

/** The owner connected to this TV from the app, so it can be checked again even if it asked for Allow before. */
export function connectedByHand(state: DailyState, tv: Pick<KnownTv, 'host' | 'id' | 'device' | 'model'>): DailyState {
  const key = tvKey(tv)
  return state.skip.includes(key) ? { ...state, skip: state.skip.filter((k) => k !== key) } : state
}
