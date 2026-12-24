// Snowa TVs (#137): Android's setup app takes Home once the Huma launcher is off, and the Huma launcher switches
// USB debugging off whenever it starts.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:net'
import { configurePaths } from '../src/main/paths'
import * as T from '../src/main/tv'
import * as D from '../src/main/debloat'
import * as L from '../src/main/launcher'
import * as H from '../src/main/home'
import { englishOf } from '../src/main/i18n'
import { FakeTv, newTv, startFakeAdbd } from './fake-adbd'

const home = mkdtempSync(join(tmpdir(), 'cytv-test-'))
process.env.HOME = home
process.env.USERPROFILE = home
configurePaths(resolve('resources'), join(home, 'data'))

const HUMA = 'ir.huma.android.launcher'
const HUMA_HOME = `${HUMA}/.MainActivity`
const SETUP = 'com.android.provision/.DefaultActivity'
const OURS = 'io.github.wingedpanther.cleanmytv.home/.MainActivity'

describe('a Snowa TV', () => {
  let tv: FakeTv
  let server: Server

  beforeAll(async () => {
    tv = newTv()
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), () => {})
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })
  beforeEach(() => {
    for (const c of [HUMA_HOME, SETUP, OURS]) tv.packages.set(c.split('/')[0], 'enabled')
    tv.homeClaims = [HUMA_HOME, SETUP, OURS]
    // The Huma launcher beats the setup app, and the setup app beats the Home setting.
    tv.homeOutranks = [HUMA_HOME, SETUP]
    tv.home = HUMA_HOME
    tv.settings.delete('device_provisioned')
    tv.settings.delete('user_setup_complete')
  })

  it('takes the Huma launcher for the stock one, and switches it off in the handover', async () => {
    expect(await L.detectStock()).toBe(HUMA)
    expect(L.toSwitchOff(HUMA)).toBe(HUMA)
  })

  it('switches the setup app off once it takes Home, after marking the TV as set up', async () => {
    const r = await L.switchTo(OURS)
    expect(r.ok).toBe(true)
    expect(tv.home).toBe(OURS)
    expect(tv.packages.get(HUMA)).toBe('disabled')
    expect(tv.packages.get('com.android.provision')).toBe('disabled')
    expect(tv.settings.get('device_provisioned')).toBe('1')
    expect(tv.settings.get('user_setup_complete')).toBe('1')
    const cmds = tv.commands
    expect(cmds.lastIndexOf('settings put secure user_setup_complete 1')).toBeLessThan(cmds.lastIndexOf('pm disable-user --user 0 com.android.provision'))
  })

  it('turns both back on when Home is given back, and says USB debugging goes off', async () => {
    expect((await L.switchTo(OURS)).ok).toBe(true)
    const r = await L.useStock()
    expect(r.ok).toBe(true)
    expect(tv.home).toBe(HUMA_HOME)
    expect(tv.packages.get('com.android.provision')).toBe('enabled')
    expect(englishOf(r.warnings.join('\n'))).toMatch(/switches Developer options and USB debugging off when it starts/)
  })

  it('hands over when the Huma launcher is already off and the setup app is Home', async () => {
    tv.packages.set(HUMA, 'disabled')
    tv.home = SETUP
    expect(await L.detectStock()).toBe('none')
    expect((await L.switchTo(OURS)).ok).toBe(true)
    expect(tv.home).toBe(OURS)
    expect(tv.packages.get('com.android.provision')).toBe('disabled')
  })

  it('puts the setup app and the Huma launcher back when Home still does not stick', async () => {
    tv.packages.set('com.snowa.other', 'enabled')
    tv.homeOutranks = [HUMA_HOME, SETUP, 'com.snowa.other/.Home']
    const r = await L.switchTo(OURS)
    tv.homeOutranks = [HUMA_HOME, SETUP]
    tv.packages.delete('com.snowa.other')
    expect(r.ok).toBe(false)
    expect(tv.packages.get('com.android.provision')).toBe('enabled')
    expect(tv.home).toBe(HUMA_HOME)
    expect(englishOf(r.warnings.join('\n'))).toMatch(/Turn them on again on the TV before you try again/)
  })

  it('tells the desktop app the TV has a launcher that switches USB debugging off', async () => {
    expect((await D.plan('custom')).adbOff).toBe(HUMA)
    expect((await H.status()).adbOff).toBe(HUMA)
  })
})
