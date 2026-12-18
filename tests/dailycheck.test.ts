// The daily check: which TVs are due, when it connects, and when it tells the owner.
import { describe, expect, it } from 'vitest'
import type { ConnStatus, KnownTv } from '@shared/api'
import { DAY, connectedByHand, due, emptyState, isNews, runOnce, tvKey, type DailyDeps, type DailyState } from '../src/main/dailycheck'

const living: KnownTv = { host: '192.168.1.20', device: 'BRAVIA_CT1', model: 'K-85XR30M2', id: 'abc', lastUsed: 2 }
const bedroom: KnownTv = { host: '192.168.1.21', device: 'stepup', model: 'MiTV-MZTU1', lastUsed: 1 }
const NOW = 100 * DAY

/** A house of TVs: each answers its connect with [answers], and has [back] on again. */
function house(opts: { answers?: Record<string, ConnStatus['state']>; back?: Record<string, string[]>; busy?: boolean; window?: string; state?: DailyState }) {
  let status: ConnStatus = opts.window ? { state: 'connected', host: opts.window } : { state: 'idle' }
  let saved: DailyState = opts.state ?? emptyState()
  const calls: string[] = []
  const told: [string, string[]][] = []
  const deps: DailyDeps = {
    tvs: () => [living, bedroom],
    status: () => status,
    connect: async (tv) => {
      calls.push(`connect ${tv.host}`)
      const state = opts.answers?.[tv.host] ?? 'connected'
      status = { state, host: tv.host }
      return status
    },
    disconnect: () => { calls.push('disconnect'); status = { state: 'idle' } },
    cameBack: async () => opts.back?.[status.host ?? ''] ?? [],
    busy: () => opts.busy ?? false,
    notify: (tv, pkgs) => told.push([tv.host, pkgs]),
    load: () => structuredClone(saved),
    save: (s) => { saved = s }
  }
  return { deps, calls, told, saved: () => saved }
}

describe('the daily check', () => {
  it('names a TV by its id, else device and model, else address', () => {
    expect(tvKey(living)).toBe('id:abc')
    expect(tvKey(bedroom)).toBe('dev:stepup/MiTV-MZTU1')
    expect(tvKey({ host: '10.0.0.5' })).toBe('host:10.0.0.5')
  })

  it('is due once a day per TV, and never for a TV that asked for Allow', () => {
    const state: DailyState = { checked: { [tvKey(living)]: NOW - DAY + 1 }, told: {}, skip: [tvKey(bedroom)] }
    expect(due([living, bedroom], state, NOW)).toEqual([])
    expect(due([living, bedroom], state, NOW + 1)).toEqual([living])
    expect(due([living, bedroom], emptyState(), NOW)).toEqual([living, bedroom])
  })

  it('connects to each TV in turn, tells the owner what came back, and leaves each one disconnected', async () => {
    const h = house({ back: { [living.host]: ['com.sony.dtv.promos'] } })
    expect(await runOnce(h.deps, NOW)).toEqual([tvKey(living), tvKey(bedroom)])
    expect(h.calls).toEqual([`connect ${living.host}`, 'disconnect', `connect ${bedroom.host}`, 'disconnect'])
    expect(h.told).toEqual([[living.host, ['com.sony.dtv.promos']]])
    expect(h.saved().checked[tvKey(bedroom)]).toBe(NOW)
  })

  it("doesn't say the same apps again the next day, but does when another comes back", async () => {
    const h = house({ back: { [living.host]: ['a.b'] } })
    await runOnce(h.deps, NOW)
    await runOnce(h.deps, NOW + DAY)
    expect(h.told).toHaveLength(1)
    const later = house({ back: { [living.host]: ['a.b', 'c.d'] }, state: h.saved() })
    await runOnce(later.deps, NOW + 2 * DAY)
    expect(later.told).toEqual([[living.host, ['a.b', 'c.d']]])
    expect(isNews(['a.b'], ['a.b', 'c.d'])).toBe(false)
  })

  it('uses the connection the window has to that TV, and leaves it open', async () => {
    const h = house({ window: living.host, back: { [living.host]: ['a.b'] } })
    await runOnce(h.deps, NOW)
    expect(h.calls).toEqual([])
    expect(h.told).toEqual([[living.host, ['a.b']]])
    // The other TV waits: the window's connection is the owner's.
    expect(h.saved().checked[tvKey(bedroom)]).toBeUndefined()
  })

  it('skips a TV that asks for Allow from then on, and tries an unreachable one again next round', async () => {
    const h = house({ answers: { [living.host]: 'waiting-auth', [bedroom.host]: 'error' } })
    expect(await runOnce(h.deps, NOW)).toEqual([])
    expect(h.calls).toEqual([`connect ${living.host}`, 'disconnect', `connect ${bedroom.host}`])
    expect(h.saved().skip).toEqual([tvKey(living)])
    expect(h.saved().checked).toEqual({})
    expect(connectedByHand(h.saved(), living).skip).toEqual([])
  })

  it('leaves the TVs alone while a job runs', async () => {
    const h = house({ busy: true })
    expect(await runOnce(h.deps, NOW)).toEqual([])
    expect(h.calls).toEqual([])
  })
})
