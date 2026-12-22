// Projectivy and the other launchers people install are never taken for the TV's own launcher (#221).
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Server } from 'node:net'
import { configurePaths } from '../src/main/paths'
import * as T from '../src/main/tv'
import * as D from '../src/main/debloat'
import * as L from '../src/main/launcher'
import { FakeTv, newTv, startFakeAdbd } from './fake-adbd'

const home = mkdtempSync(join(tmpdir(), 'cytv-test-'))
process.env.HOME = home
process.env.USERPROFILE = home
configurePaths(resolve('resources'), join(home, 'data'))

const PROJECTIVY = 'com.spocky.projengmenu'
const LX = 'com.google.android.apps.tv.launcherx'
const CHOOSER = 'android/com.android.internal.app.ResolverActivity'

describe("the TV's own launcher", () => {
  let tv: FakeTv
  let server: Server

  beforeAll(async () => {
    tv = newTv()
    tv.packages.set(PROJECTIVY, 'enabled')
    tv.packages.set(LX, 'disabled')
    tv.homeClaims = [`${PROJECTIVY}/.MainActivity`, `${LX}/.home.HomeActivity`]
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), () => {})
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it("isn't Projectivy when Android's chooser has only Projectivy left (Haier MatrixTV DR)", async () => {
    tv.home = CHOOSER
    expect(await L.detectStock()).toBe('none')
  })

  it("isn't Projectivy when Projectivy is Home and Google TV's launcher is off", async () => {
    tv.home = `${PROJECTIVY}/.MainActivity`
    expect(await L.detectStock()).toBe('none')
  })

  it("is Google TV's launcher when it is still on next to Projectivy", async () => {
    tv.packages.set(LX, 'enabled')
    tv.home = `${PROJECTIVY}/.MainActivity`
    expect(await L.detectStock()).toBe(LX)
    tv.packages.set(LX, 'disabled')
  })

  it('forgets Projectivy that an older version remembered, for Share my list and Restore', () => {
    const st = T.getStatus()
    mkdirSync(join(home, 'data'), { recursive: true })
    writeFileSync(join(home, 'data', 'stock-launchers.json'), JSON.stringify({ [st.probe?.device || st.host || '']: PROJECTIVY }))
    expect(L.stockOnTv(new Set([PROJECTIVY, LX]))).toBe(LX)
    L.rememberStock(PROJECTIVY)
    expect(L.stockOnTv(new Set([PROJECTIVY]))).toBeUndefined()
  })

  it('never lists an installed launcher among the stock ones', () => {
    for (const p of Object.keys(D.OWN_LAUNCHERS)) expect(D.stockLaunchers()).not.toContain(p)
  })
})
