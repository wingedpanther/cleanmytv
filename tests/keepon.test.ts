// An app that came back on and that the owner wants on: Clean up stops keeping it off and leaves the TV alone (#209).
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Server } from 'node:net'
import { configurePaths } from '../src/main/paths'
import * as T from '../src/main/tv'
import * as D from '../src/main/debloat'
import { defaultTick } from '../src/renderer/src/lib/ticks'
import { FakeTv, newTv, startFakeAdbd } from './fake-adbd'

const home = mkdtempSync(join(tmpdir(), 'cytv-test-'))
process.env.HOME = home
process.env.USERPROFILE = home
configurePaths(resolve('resources'), join(home, 'data'))

const HOPPR = 'com.hoppr.androidtv.thumper.prodtv'
const PROMOS = 'com.sony.dtv.promos'

describe('Keep them on', () => {
  let tv: FakeTv
  let server: Server

  beforeAll(async () => {
    tv = newTv()
    for (const p of [PROMOS, HOPPR, 'com.google.android.tvlauncher']) tv.packages.set(p, 'enabled')
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), () => {})
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  const entry = async (pkg: string) => (await D.plan('custom')).entries.find((e) => e.pkg === pkg)

  it('leaves Hoppr unticked: Orange TV needs it', async () => {
    const e = await entry(HOPPR)
    expect(e?.choice).toMatch(/Orange TV/)
    expect(e?.warning?.issue).toBe(209)
    expect(e && defaultTick(e)).toBe(false)
  })

  it('keeps the earlier pick ticked when an update turns it back on', async () => {
    expect((await D.apply({ listId: 'custom', disable: [PROMOS, HOPPR], enable: [] })).ok).toBe(true)
    tv.packages.set(PROMOS, 'enabled')
    tv.packages.set(HOPPR, 'enabled')
    expect((await D.switchedOff()).back).toEqual([{ listId: 'custom', packages: [PROMOS, HOPPR] }])
    for (const pkg of [PROMOS, HOPPR]) {
      const e = await entry(pkg)
      expect(e?.saved).toBe(true)
      expect(e && defaultTick(e)).toBe(true)
    }
  })

  it('stops saying it came back on, and leaves it on', async () => {
    const r = await D.keepOn('custom', [HOPPR])
    expect(r.ok).toBe(true)
    expect(r.summary).toContain(HOPPR)
    expect(tv.packages.get(HOPPR)).toBe('enabled')
    expect((await D.switchedOff()).back).toEqual([{ listId: 'custom', packages: [PROMOS] }])
    const e = await entry(HOPPR)
    expect(e?.saved).toBeUndefined()
    expect(e && defaultTick(e)).toBe(false)
    expect((await entry(PROMOS))?.saved).toBe(true)
  })

  it('changes nothing for an app it was not keeping off', async () => {
    expect((await D.keepOn('custom', [HOPPR])).summary).toMatch(/Nothing to change/)
  })

  it('still switches the rest off again', async () => {
    expect((await D.apply({ listId: 'custom', disable: [PROMOS], enable: [] })).ok).toBe(true)
    expect((await D.switchedOff()).back).toEqual([])
    expect(tv.packages.get(HOPPR)).toBe('enabled')
  })
})
