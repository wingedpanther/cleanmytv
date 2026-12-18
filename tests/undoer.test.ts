// Haier's app manager turns switched-off apps back on at every start (#210): Clean up shows it, unticked, with a note.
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

describe("Haier's app manager", () => {
  let tv: FakeTv
  let server: Server

  beforeAll(async () => {
    tv = newTv()
    for (const p of ['com.sony.dtv.promos', 'com.google.android.tvlauncher']) tv.packages.set(p, 'enabled')
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), () => {})
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it("isn't mentioned on a TV without it", async () => {
    const plan = await D.plan('custom')
    expect(plan.undoer).toBeUndefined()
    expect(plan.entries.map((e) => e.pkg)).not.toContain(D.UNDOER)
  })

  it('shows in the list, unticked, with a note while it is on', async () => {
    tv.packages.set(D.UNDOER, 'enabled')
    const plan = await D.plan('custom')
    expect(plan.undoer).toBe(D.UNDOER)
    const entry = plan.entries.find((e) => e.pkg === D.UNDOER)
    expect(entry?.state).toBe('enabled')
    expect(entry?.choice).toBeTruthy()
    expect(entry && defaultTick(entry)).toBe(false)
  })

  it('stops warning once it is off', async () => {
    expect((await D.apply({ listId: 'custom', disable: [D.UNDOER], enable: [] })).ok).toBe(true)
    const plan = await D.plan('custom')
    expect(plan.undoer).toBeUndefined()
    expect(plan.entries.find((e) => e.pkg === D.UNDOER)?.state).toBe('disabled')
  })
})
