import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Server } from 'node:net'
import { configurePaths } from '../src/main/paths'
import { setSinks } from '../src/main/log'
import * as T from '../src/main/tv'
import * as L from '../src/main/launcher'
import { GRID_DEFAULT } from '../src/shared/grid'
import * as H from '../src/main/home'
import * as D from '../src/main/debloat'
import { needsForUsers } from '../src/main/kept'
import { bugReport } from '../src/main/report'
import { keyboardPackages } from '../src/main/keyboard'
import * as S from '../src/main/system'
import * as Th from '../src/main/themes'
import { BUILT_IN_THEMES, THEME_KEYS, parseTheme, themeFileName, themeToFile } from '../src/shared/themes'
import { bootCheck } from '../src/main/bootcheck'
import { englishOf, UiError } from '../src/main/i18n'
import { FakeTv, newTv, startFakeAdbd } from './fake-adbd'
import { addDays, daysBetween, screenTimeCsv } from '../src/shared/screentime'

const TV_COPY = '/data/local/tmp/cleanmytv-wallpaper.jpg'
const home = mkdtempSync(join(tmpdir(), 'cytv-test-'))
process.env.HOME = home
// A resources folder of its own: the real lists and a stand-in APK, so this runs without the launcher
// having been built (CI builds it in a separate job).
const resources = join(home, 'resources')
mkdirSync(resources)
symlinkSync(resolve('resources/upstream'), join(resources, 'upstream'))
writeFileSync(join(resources, 'home.apk'), randomBytes(100 * 1024))
writeFileSync(join(resources, 'home.json'), JSON.stringify({ versionName: '1.0.0' }))
configurePaths(resources, join(home, 'data'))

describe('CleanMyTV Home', () => {
  let tv: FakeTv
  let server: Server
  let port: number
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    for (const p of ['com.google.android.apps.tv.launcherx', 'com.netflix.ninja', 'com.google.android.youtube.tv']) tv.packages.set(p, 'enabled')
    tv.home = 'com.google.android.apps.tv.launcherx/.home.HomeActivity'
    tv.homeClaims = ['com.google.android.apps.tv.launcherx/.home.HomeActivity']
    tv.leanback = ['com.netflix.ninja', 'com.google.android.youtube.tv']
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), () => {})
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('installs, starts, then hands Home over and disables the stock launcher', async () => {
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(tv.home).toBe('io.github.wingedpanther.cleanmytv.home/.MainActivity')
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('disabled')
    const order = tv.commands.filter((c) => /pm install|am start -W|pm disable-user|set-home-activity/.test(c))
    expect(order.map((c) => c.split(' ').slice(0, 2).join(' '))).toEqual(['pm install', 'pm install-existing', 'am start', 'pm disable-user', 'cmd package'])
    expect(tv.commands).toContain('pm grant io.github.wingedpanther.cleanmytv.home android.permission.RECORD_AUDIO 2>/dev/null; echo audio-granted')
    expect(tv.commands).toContain('pm grant io.github.wingedpanther.cleanmytv.home android.permission.READ_TV_LISTINGS 2>/dev/null; echo listings-granted')
    expect(await H.status()).toMatchObject({ installed: true, isHome: true, versionName: '1.0.0', bundledVersion: '1.0.0', oldLauncher: false })
  })

  it('lets Home open the input app from the background, with TCL\'s auto-start too, and installs when the TV refuses', async () => {
    const HOME = 'io.github.wingedpanther.cleanmytv.home'
    expect(tv.appops?.get(`${HOME} SYSTEM_ALERT_WINDOW`)).toBe('allow')
    expect(tv.appops?.has(`${HOME} APP_AUTO_START`)).toBe(false)
    tv.manufacturer = 'TCL'
    tv.appops = new Map()
    expect((await H.install()).ok).toBe(true)
    expect(tv.appops.get(`${HOME} SYSTEM_ALERT_WINDOW`)).toBe('allow')
    expect(tv.appops.get(`${HOME} APP_AUTO_START`)).toBe('allow')
    tv.appopsRefused = true
    tv.appops = new Map()
    expect((await H.install()).ok).toBe(true)
    expect(tv.appops.size).toBe(0)
    tv.appopsRefused = false
    tv.manufacturer = undefined
  })

  it('brings back a Home that was uninstalled for the TV\'s user, where a plain install leaves it hidden (#179)', async () => {
    const HOME = 'io.github.wingedpanther.cleanmytv.home'
    tv.packages.delete(HOME)
    tv.userGone = [HOME]
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(tv.userGone).toEqual([])
    expect(tv.home).toBe(`${HOME}/.MainActivity`)
  })

  it('gives Home back to the stock launcher, then switches to CleanMyTV Home again', async () => {
    expect((await L.useStock()).ok).toBe(true)
    expect(tv.home).toBe('com.google.android.apps.tv.launcherx/.home.HomeActivity')
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('enabled')
    expect((await H.install()).ok).toBe(true)
    expect(tv.home).toBe('io.github.wingedpanther.cleanmytv.home/.MainActivity')
  })

  it('removes the old CleanYourTV launcher only once it is not Home, and clears its settings', async () => {
    tv.packages.set('com.gathin.tvhome', 'enabled')
    tv.homeClaims.push('com.gathin.tvhome/.MainActivity')
    tv.settings.set('enabled_accessibility_services', 'com.gathin.tvhome/.InputKeyService:com.other/.Svc')
    tv.home = 'com.gathin.tvhome/.MainActivity'
    expect((await H.status()).oldLauncher).toBe(true)
    expect((await L.removeOld()).ok).toBe(false)
    expect(tv.packages.has('com.gathin.tvhome')).toBe(true)
    // Installing over it: the stock launcher is already off, so nothing else is disabled.
    const before = tv.commands.length
    expect((await H.install()).ok).toBe(true)
    expect(tv.commands.slice(before).some((c) => c.startsWith('pm disable-user'))).toBe(false)
    expect((await L.removeOld()).ok).toBe(true)
    expect(tv.packages.has('com.gathin.tvhome')).toBe(false)
    expect(tv.settings.get('enabled_accessibility_services')).toBe('com.other/.Svc')
  })

  it('leaves Home where it was when the switch does not stick', async () => {
    expect((await L.useStock()).ok).toBe(true)
    tv.homeStuck = true
    const r = await L.switchTo('io.github.wingedpanther.cleanmytv.home/.MainActivity')
    tv.homeStuck = false
    expect(r.ok).toBe(false)
    expect(tv.home).toBe('com.google.android.apps.tv.launcherx/.home.HomeActivity')
    expect((await H.install()).ok).toBe(true)
  })

  it("keeps the handover when another launcher ties and Android answers with its chooser (Haier MatrixTV EE)", async () => {
    expect((await L.useStock()).ok).toBe(true)
    tv.homeChooser = true
    const r = await L.switchTo('io.github.wingedpanther.cleanmytv.home/.MainActivity')
    tv.homeChooser = false
    expect(r.ok).toBe(true)
    expect(r.warnings).toContain('Another launcher also claims Home, so the TV may ask which one to use when you press Home. Pick CleanMyTV Home, then Always.')
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('disabled')
    // The Home step again, with the chooser still up: the stock launcher is already off, so nothing else goes.
    const again = await H.install()
    expect(again.ok).toBe(true)
    expect(tv.commands.filter((c) => c.startsWith('pm disable-user')).slice(-1)[0]).toBe('pm disable-user --user 0 com.google.android.apps.tv.launcherx')
  })

  it("only keeps Android's chooser when the switch said Success and Home is one of the choices", () => {
    const pkg = 'io.github.wingedpanther.cleanmytv.home'
    const both = [pkg, 'com.spocky.projengmenu']
    expect(L.keepsChooser('android', 'Success', both, pkg)).toBe(true)
    expect(L.keepsChooser('android/com.android.internal.app.ResolverActivity', 'Success\n', both, pkg)).toBe(true)
    expect(L.keepsChooser('android', 'Failure', both, pkg)).toBe(false)
    expect(L.keepsChooser('android', '', both, pkg)).toBe(false)
    expect(L.keepsChooser('android', 'Success', ['com.spocky.projengmenu'], pkg)).toBe(false)
    expect(L.keepsChooser('com.google.android.apps.tv.launcherx/.home.HomeActivity', 'Success', both, pkg)).toBe(false)
  })

  it('says what to run, instead of failing outright, when the TV drops off with the stock launcher off (D6)', async () => {
    expect((await L.useStock()).ok).toBe(true)
    tv.dropOn = /^cmd package set-home-activity --user 0 io\.github/
    const r = await L.switchTo('io.github.wingedpanther.cleanmytv.home/.MainActivity')
    expect(r.ok).toBe(false)
    expect(r.summary).toBe('The TV stopped answering while Home was switched.')
    expect(r.warnings[0]).toBe('Could not give Home back automatically. Run: pm enable --user 0 com.google.android.apps.tv.launcherx')
    // Back on the network, the next go puts things right.
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
    expect((await H.install()).ok).toBe(true)
    expect(tv.home).toBe('io.github.wingedpanther.cleanmytv.home/.MainActivity')
  })

  it('puts the stock launcher back when a command fails after it went off (D6)', async () => {
    expect((await L.useStock()).ok).toBe(true)
    // A command that times out leaves the connection up: the rollback can still run.
    const shell = T.tv().shell.bind(T.tv())
    const spy = vi.spyOn(T.tv(), 'shell').mockImplementation(async (c: string, ms?: number) => {
      if (c.startsWith('cmd package set-home-activity --user 0 io.github')) throw new Error('"cmd package set-home-activity" did not finish within 120 s.')
      return shell(c, ms)
    })
    const r = await L.switchTo('io.github.wingedpanther.cleanmytv.home/.MainActivity')
    spy.mockRestore()
    expect(r.ok).toBe(false)
    expect(r.warnings[0]).toBe('com.google.android.apps.tv.launcherx was put back as Home.')
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('enabled')
    expect(tv.home).toBe('com.google.android.apps.tv.launcherx/.home.HomeActivity')
    expect((await H.install()).ok).toBe(true)
  })

  it('reads and changes CleanMyTV Home settings live, and refuses bad values', async () => {
    const first = await H.readConfig()
    expect(first).toMatchObject({ accent: '#E5484D', focus: 'glow', visualiser: true, columns: 6, has_wallpaper: false })
    const next = await H.setConfig({ accent: '#2ec4b6', focus: 'outline', columns: 12, viz_style: 'mirror', order: ['com.netflix.ninja'] })
    expect(next).toMatchObject({ accent: '#2EC4B6', focus: 'outline', columns: 8, viz_style: 'mirror', order: ['com.netflix.ninja'] })
    expect(tv.homeConfig.columns).toBe(8)
    // Quotes and shell syntax in the greeting travel as base64 and arrive as plain text.
    expect((await H.setConfig({ greeting: "Sam's TV $(reboot) 🎬" })).greeting).toBe("Sam's TV $(reboot) 🎬")
    expect(tv.commands.some((c) => c.includes('reboot'))).toBe(false)
    await expect(H.setConfig({ accent: "#FFF'; reboot; '" })).rejects.toThrow(/colour/)
    await expect(H.setConfig({ focus: 'spin' as never })).rejects.toThrow(/focus/)
    await expect(H.setConfig({ order: ['ok.pkg', 'bad;pkg'] })).rejects.toThrow(/package/)
  })

  it('sends layouts, quick settings, rows and folders, and refuses bad ones', async () => {
    const cfg = await H.setConfig({
      layout: 'rail', quick: ['settings', 'wifi'], sections: ['grid', 'dock'], top_space: 90,
      rows: [{ name: '  Watch\n', apps: ['com.netflix.ninja', 'com.netflix.ninja'] }],
      folders: [{ name: "Kids' stuff", apps: ['com.google.android.youtube.tv'] }]
    })
    expect(cfg).toMatchObject({ layout: 'rail', quick: ['settings', 'wifi'], sections: ['grid', 'dock'], top_space: 80 })
    expect(cfg.rows).toEqual([{ name: 'Watch', apps: ['com.netflix.ninja'] }])
    expect(cfg.folders[0].name).toBe("Kids' stuff")
    await expect(H.setConfig({ layout: 'mosaic' as never })).rejects.toThrow(/layout/)
    await expect(H.setConfig({ quick: ['settings', 'reboot' as never] })).rejects.toThrow(/quick/)
    await expect(H.setConfig({ folders: [{ name: '', apps: [] }] })).rejects.toThrow(/folders/)
    await expect(H.setConfig({ rows: [{ name: 'x', apps: ['bad;pkg'] }] })).rejects.toThrow(/rows/)
    await expect(H.setConfig({ rows: Array.from({ length: 9 }, (_, i) => ({ name: `r${i}`, apps: [] })) })).rejects.toThrow(/rows/)
  })

  it('puts apps in the top bar next to the quick settings, and sets the idle screen', async () => {
    const cfg = await H.setConfig({ quick: ['wifi', 'app:com.netflix.ninja', 'settings', 'app:com.netflix.ninja'], idle_minutes: 90 })
    expect(cfg).toMatchObject({ quick: ['wifi', 'app:com.netflix.ninja', 'settings'], idle_minutes: 60 })
    await expect(H.setConfig({ quick: ['app:bad;pkg'] as never })).rejects.toThrow(/quick/)
    await expect(H.setConfig({ quick: Array.from({ length: 7 }, (_, i) => `app:com.example.a${i}` as const) })).rejects.toThrow(/up to 6 apps/)
    expect((await H.setConfig({ idle_minutes: 0 })).idle_minutes).toBe(0)
  })

  it('takes the Open CleanMyTV Home job, pressed or held (#137)', async () => {
    const cfg = await H.setConfig({ buttons: [{ code: 3, action: 'launcher', hold: 'launcher' }] })
    expect(cfg.buttons).toEqual([{ code: 3, action: 'launcher', hold: 'launcher' }])
    await H.setConfig({ buttons: [] })
  })

  it("lists the launcher's own apps and drops malformed entries", async () => {
    expect((await H.apps()).map((a) => a.pkg)).toEqual(['com.netflix.ninja', 'com.google.android.youtube.tv'])
  })

  it('lists no apps, and no error, when CleanMyTV Home is not on the TV (#141)', async () => {
    const pkg = 'io.github.wingedpanther.cleanmytv.home'
    const state = tv.packages.get(pkg)!
    tv.packages.delete(pkg)
    try {
      expect(await H.apps()).toEqual([])
    } finally {
      tv.packages.set(pkg, state)
    }
  })

  it('maps remote buttons, switches the key service on and off, and reads the button log', async () => {
    const svc = 'io.github.wingedpanther.cleanmytv.home/io.github.wingedpanther.cleanmytv.home.KeyService'
    tv.settings.set('enabled_accessibility_services', 'com.other/.Svc')
    const cfg = await H.setConfig({ buttons: [{ code: 83, action: 'settings' }, { code: 83, action: 'home' }, { code: 183, action: 'app', app: 'com.netflix.ninja' }] })
    expect(cfg.buttons).toEqual([{ code: 83, action: 'settings' }, { code: 183, action: 'app', app: 'com.netflix.ninja' }])
    // TCL remotes send vendor codes like 4001 (#47).
    expect((await H.setConfig({ buttons: [{ code: 4001, action: 'settings' }] })).buttons).toEqual([{ code: 4001, action: 'settings' }])
    // Sony sends one key code for several buttons; the scan code tells them apart (#148).
    const sony = [{ code: 296, scan: 405, action: 'home' as const }, { code: 296, scan: 406, action: 'settings' as const }, { code: 296, scan: 405, action: 'back' as const }]
    expect((await H.setConfig({ buttons: sony })).buttons).toEqual(sony.slice(0, 2))
    await expect(H.setConfig({ buttons: [{ code: 296, scan: -1, action: 'settings' }] })).rejects.toThrow(/buttons/)
    await expect(H.setConfig({ buttons: [{ code: 70000, action: 'settings' }] })).rejects.toThrow(/buttons/)
    await expect(H.setConfig({ buttons: [{ code: 0, action: 'settings' }] })).rejects.toThrow(/buttons/)
    await expect(H.setConfig({ buttons: [{ code: 5, action: 'reboot' as never }] })).rejects.toThrow(/buttons/)
    await expect(H.setConfig({ buttons: [{ code: 5, action: 'app', app: 'bad;pkg' }] })).rejects.toThrow(/buttons/)
    expect((await H.setRemoteButtons(true)).buttons_on).toBe(true)
    expect(tv.settings.get('enabled_accessibility_services')).toBe(`com.other/.Svc:${svc}`)
    expect(tv.settings.get('accessibility_enabled')).toBe('1')
    expect((await H.setRemoteButtons(false)).buttons_on).toBe(false)
    expect(tv.settings.get('enabled_accessibility_services')).toBe('com.other/.Svc')
    expect(await H.keys()).toEqual([
      { seq: 7, code: 83, name: 'KEYCODE_NOTIFICATION' },
      { seq: 8, code: 296, scan: 405, name: 'KEYCODE_VIDEO_APP_8' },
      { seq: 9, code: 296, name: 'KEYCODE_VIDEO_APP_8' }
    ])
  })

  it('uploads a wallpaper in pieces and removes it', async () => {
    const jpeg = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(150 * 1024)])
    const cfg = await H.setWallpaper(jpeg.toString('base64'))
    expect(cfg.has_wallpaper).toBe(true)
    expect(tv.files.get('/data/data/home/wallpaper.jpg')?.equals(jpeg)).toBe(true)
    expect(tv.commands.filter((c) => c.includes('wallpaper_chunk')).length).toBeGreaterThan(1)
    await expect(H.setWallpaper(Buffer.from('not a jpeg').toString('base64'))).rejects.toThrow(/JPEG/)
    expect((await H.setWallpaper(null)).has_wallpaper).toBe(false)
  })

  describe('when the TV kills Home in the middle of an upload (#121)', () => {
    const FIRE = Buffer.from('fireplace.mp4').toString('base64')
    const video = randomBytes(300 * 1024)
    const begins = (): number => tv.commands.filter((c) => /--method \w+_file_begin/.test(c)).length
    let before = 0
    beforeEach(() => {
      before = begins()
      tv.homeUploadCalls = 0
      tv.homeHeld = undefined
    })
    afterEach(() => {
      tv.homeDiesAt = undefined
      tv.homeDiesInCall = undefined
      tv.homeForgets = undefined
    })

    it('a Home that picks the file up from disk needs no second go', async () => {
      tv.homeDiesAt = [3]
      await H.sendFile('fire_file', FIRE, video, 'fireplace')
      expect(tv.files.get('/data/data/home/fire/fireplace.mp4')?.equals(video)).toBe(true)
      expect(begins() - before).toBe(1)
    })

    it('an older Home that says "fire_file_begin first" gets the file again from the start', async () => {
      tv.homeForgets = true
      tv.homeDiesAt = [3]
      await H.sendFile('fire_file', FIRE, video, 'fireplace')
      expect(tv.files.get('/data/data/home/fire/fireplace.mp4')?.equals(video)).toBe(true)
      expect(begins() - before).toBe(2)
    })

    it('a call that dies with the process sends the file again', async () => {
      tv.homeDiesInCall = true
      tv.homeDiesAt = [4]
      await H.sendFile('fire_file', FIRE, video, 'fireplace')
      expect(tv.files.get('/data/data/home/fire/fireplace.mp4')?.equals(video)).toBe(true)
      expect(begins() - before).toBe(2)
    })

    it('gives up after the second go, with the error it always gave', async () => {
      tv.homeForgets = true
      tv.homeDiesAt = [3, 5]
      const e = await H.sendFile('fire_file', FIRE, video, 'fireplace').catch((x: unknown) => x)
      expect(e).toBeInstanceOf(UiError)
      expect(englishOf(e)).toMatch(/^CleanMyTV Home didn't answer: .*fire_file_begin first/s)
      expect(begins() - before).toBe(2)
    })

    it('theme and slideshow pictures go again too', async () => {
      const pic = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(120 * 1024)])
      tv.homeForgets = true
      tv.homeDiesAt = [2]
      await H.themePackPut({ id: 'aurora', name: 'Aurora', look: {}, picture: 1, jpeg: pic.toString('base64') })
      expect(tv.files.get('/data/data/home/pack/aurora/1.jpg')?.equals(pic)).toBe(true)
      tv.homeUploadCalls = 0
      tv.homeDiesAt = [2]
      await H.setSlides([pic.toString('base64')])
      expect(tv.files.get('/data/data/home/slide/0.jpg')?.equals(pic)).toBe(true)
      expect(begins() - before).toBe(4)
    })
  })

  it('puts the settings and wallpaper back when a fresh install starts empty', async () => {
    const jpeg = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(20 * 1024)])
    await H.setWallpaper(jpeg.toString('base64'))
    await H.setConfig({ accent: '#7C5CFF', layout: 'split', quick: ['wifi', 'sleep'], order: ['com.netflix.ninja'] })
    // An uninstall or a factory reset: no settings file and no wallpaper.
    tv.homeConfig = {}
    tv.homeFresh = true
    tv.files.delete('/data/data/home/wallpaper.jpg')
    // A fresh launcher's defaults must not replace the good copy.
    expect((await H.readConfig()).configured).toBe(false)
    const r = await H.install()
    expect(r.summary).toMatch(/settings and wallpaper came back/)
    expect(tv.homeConfig).toMatchObject({ accent: '#7C5CFF', layout: 'split', quick: ['wifi', 'sleep'], order: ['com.netflix.ninja'] })
    expect(tv.files.get('/data/data/home/wallpaper.jpg')?.equals(jpeg)).toBe(true)
    // A launcher that kept its settings is left alone.
    const before = tv.commands.length
    expect((await H.install()).summary).not.toMatch(/came back/)
    expect(tv.commands.slice(before).some((c) => c.includes('wallpaper_begin'))).toBe(false)
    await H.setWallpaper(null)
  })

  it('keeps the location and greeting out of the activity log', async () => {
    const lines: string[] = []
    setSinks((l) => lines.push(l.text), () => {})
    const change = { greeting: 'Hello Sam', weather_place: 'Dublin', weather_lat: 53.3331, weather_lon: -6.2489, accent: '#2ec4b6' }
    try {
      await H.setConfig(change)
      await H.readConfig()
      await H.setWallpaper(Buffer.concat([Buffer.from([0xff, 0xd8]), randomBytes(62)]).toString('base64'))
      await H.setWallpaper(null)
    } finally {
      setSinks(() => {}, () => {})
    }
    expect(tv.homeConfig).toMatchObject({ greeting: 'Hello Sam', weather_place: 'Dublin', weather_lat: 53.3331 })
    const text = lines.join('\n')
    expect(text).toContain('#2EC4B6')
    expect(text).toContain('"greeting":"(hidden)"')
    for (const secret of ['Sam', 'Dublin', '53.3331', '6.2489']) expect(text).not.toContain(secret)
    // Short enough to have been logged as a command, which would carry the same values in base64.
    expect(text).not.toContain('set64')
    expect(text).toContain('wallpaper_begin')
  })

  it('saves the look before the first theme, keeps it through more themes, and puts it back', async () => {
    Th.forget()
    const mine = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(30 * 1024)])
    await H.setWallpaper(mine.toString('base64'))
    await H.setConfig({ accent: '#123456', focus: 'none', tile_scale: 80, columns: 4, rows: [{ name: 'Kids', apps: ['com.netflix.ninja'] }] })
    expect(await Th.backup()).toEqual({ savedAt: null, withWallpaper: false, wallpaperAtRisk: false })
    const art = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(10 * 1024)])
    // Layout and personal keys in a theme are ignored.
    const cfg = await Th.apply({ name: 'Aurora', look: { ...BUILT_IN_THEMES[0].look, columns: 8, greeting: 'Hi' } as never, wallpaper: art.toString('base64') })
    expect(cfg).toMatchObject({ accent: '#2EC4B6', focus: 'lift', tile_scale: 80, columns: 4 })
    expect(cfg.greeting).not.toBe('Hi')
    expect(cfg.rows).toEqual([{ name: 'Kids', apps: ['com.netflix.ninja'] }])
    expect(tv.files.get('/data/data/home/wallpaper.jpg')?.equals(art)).toBe(true)
    const saved = await Th.backup()
    expect(saved).toMatchObject({ withWallpaper: true, wallpaperAtRisk: false })
    expect(saved.savedAt).toBeGreaterThan(0)

    // More themes and a change of the owner's own don't replace the saved look.
    await Th.apply({ name: 'Ember', look: BUILT_IN_THEMES[1].look, wallpaper: art.toString('base64') })
    await H.setConfig({ accent: '#ABCDEF' })
    expect((await Th.backup()).savedAt).toBe(saved.savedAt)

    const back = await Th.restore()
    expect(back).toMatchObject({ accent: '#123456', focus: 'none', tile_scale: 80 })
    expect(tv.files.get('/data/data/home/wallpaper.jpg')?.equals(mine)).toBe(true)
    expect((await Th.backup()).savedAt).toBeNull()
    await expect(Th.restore()).rejects.toThrow(/no saved look/)

    // A theme without a wallpaper key keeps the TV's; null removes it.
    await Th.apply({ name: 'Plain', look: { accent: '#FFFFFF' } })
    expect(tv.files.has('/data/data/home/wallpaper.jpg')).toBe(true)
    await Th.apply({ name: 'Bare', look: {}, wallpaper: null })
    expect(tv.files.has('/data/data/home/wallpaper.jpg')).toBe(false)
    // Putting back a look that had no wallpaper removes the theme's.
    Th.forget()
    await Th.apply({ name: 'Aurora', look: {}, wallpaper: art.toString('base64') })
    await Th.restore()
    expect(tv.files.has('/data/data/home/wallpaper.jpg')).toBe(false)
  })

  it("warns before the first theme when the TV's wallpaper came from elsewhere", async () => {
    Th.forget()
    await H.setWallpaper(Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(4 * 1024)]).toString('base64'))
    // Set by an older app on another computer: no copy here or on the TV.
    rmSync(H.backupBase() + '.jpg')
    tv.files.delete(TV_COPY)
    expect(await Th.backup()).toMatchObject({ savedAt: null, wallpaperAtRisk: true })
    await Th.apply({ name: 'Nord', look: { accent: '#81A1C1' } })
    expect(await Th.backup()).toMatchObject({ withWallpaper: false, wallpaperAtRisk: false })
    Th.forget()
    await H.setWallpaper(null)
  })

  it('keeps a copy of the wallpaper on the TV for other computers', async () => {
    const jpeg = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(12 * 1024)])
    await H.setWallpaper(jpeg.toString('base64'))
    expect(tv.files.get(TV_COPY)?.equals(jpeg)).toBe(true)
    // Another computer: no copy here, but the TV has one.
    rmSync(H.backupBase() + '.jpg')
    expect(await Th.backup()).toMatchObject({ savedAt: null, wallpaperAtRisk: false })
    const out = join(home, 'elsewhere.cmtvtheme')
    expect(await Th.save('Elsewhere', async () => out)).toMatchObject({ ok: true, warnings: [] })
    expect(Buffer.from(parseTheme(readFileSync(out, 'utf8')).wallpaper as string, 'base64').equals(jpeg)).toBe(true)
    expect(readFileSync(H.backupBase() + '.jpg').equals(jpeg)).toBe(true)
    // Set by the older app from here: the copy here goes onto the TV.
    tv.files.delete(TV_COPY)
    expect(await H.wallpaperCopy()).toBe(jpeg.toString('base64'))
    expect(tv.files.get(TV_COPY)?.equals(jpeg)).toBe(true)
    await H.setWallpaper(null)
    expect(tv.files.has(TV_COPY)).toBe(false)
  })

  it('saves the look with the wallpaper this computer sent, and reads it back', async () => {
    const jpeg = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(8 * 1024)])
    await H.setWallpaper(jpeg.toString('base64'))
    await H.setConfig({ accent: '#7C5CFF', viz_style: 'mirror', greeting: 'Hello Sam' })
    const out = join(home, 'saved.cmtvtheme')
    let asked = ''
    const r = await Th.save('  Living room ', async (n) => { asked = n; return out })
    expect(asked).toBe('Living room')
    expect(r).toMatchObject({ ok: true, warnings: [] })
    const t = parseTheme(readFileSync(out, 'utf8'))
    expect(t.name).toBe('Living room')
    expect(t.look).toMatchObject({ accent: '#7C5CFF', viz_style: 'mirror' })
    expect(Object.keys(t.look).sort()).toEqual([...THEME_KEYS].sort())
    expect(Buffer.from(t.wallpaper as string, 'base64').equals(jpeg)).toBe(true)
    // Not the whole file: the random wallpaper's base64 can spell anything.
    expect(JSON.stringify(t.look)).not.toContain('Sam')
    expect(t.look).not.toHaveProperty('greeting')
    expect(await Th.save('x', async () => null)).toBeNull()
    await H.setWallpaper(null)
  })

  it('saves the look on the TV as a theme, and says why when it needs a wallpaper', async () => {
    await H.setWallpaper(null)
    await expect(H.saveThemeOnTv('Evening')).rejects.toThrow(/put a wallpaper on first/)
    await H.setWallpaper(Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(64)]).toString('base64'))
    const cfg = await H.saveThemeOnTv('  Evening\u0007 ')
    expect(tv.homeThemes).toContain('Evening')
    expect(cfg.themes_on_tv).toBeGreaterThan(0)
    await H.setWallpaper(null)
  })

  it('takes the built-in themes off the TV and keeps the ones saved there (#145)', async () => {
    tv.homeThemes = ['Evening']
    await H.themePackBegin()
    expect((await H.themePackEnd(['aurora', 'dusk', 'Bad id'])).themes_on_tv).toBe(3)
    expect(tv.homePack).toEqual(['aurora', 'dusk'])
    const cfg = await H.themePackRemove()
    expect(tv.homePack).toEqual([])
    expect(cfg.themes_on_tv).toBe(1)
  })

  it('describes the TV for a bug report without its address or the owner\'s settings', async () => {
    await H.setConfig({ greeting: 'Hello Sam', weather_place: 'Dublin' })
    const text = await bugReport('9.9.9')
    expect(text).toMatch(/^CleanMyTV 9\.9\.9, /)
    expect(text).toContain('TV: Sony BRAVIA 4K VH2')
    expect(text).toMatch(/Home: \S+\/\S+/)
    expect(text).toMatch(/CleanMyTV Home: \S+ installed/)
    expect(text).toMatch(/\nOn \(\d+\):\n(.*\n)*io\.github\.wingedpanther\.cleanmytv\.home/)
    expect(text).toMatch(/\nSwitched off \(\d+\):\n/)
    for (const secret of [T.host(), 'Sam', 'Dublin']) expect(text).not.toContain(secret)
  })

  it('takes the 1.3.0 focus and feel settings', async () => {
    const cfg = await H.setConfig({ focus: 'lift', name_focus: true, follow_colour: true, pin_focus: true, tilt: true })
    expect(cfg).toMatchObject({ focus: 'lift', name_focus: true, follow_colour: true, pin_focus: true, tilt: true })
    await expect(H.setConfig({ focus: 'sparkle' as never })).rejects.toThrow(/focus/)
    await expect(H.setConfig({ tilt: 'yes' as never })).rejects.toThrow(/tilt/)
    await H.setConfig({ focus: 'glow', name_focus: false, follow_colour: false, pin_focus: false, tilt: false })
  })

  it('takes weather places and gives now playing its access only with the section', async () => {
    const cfg = await H.setConfig({ weather_place: ' Dublin\n', weather_lat: 53.333123, weather_lon: -6.24889, weather_unit: 'f' })
    expect(cfg).toMatchObject({ weather_place: 'Dublin', weather_lat: 53.3331, weather_lon: -6.2489, weather_unit: 'f' })
    await expect(H.setConfig({ weather_lat: 91 })).rejects.toThrow(/weather_lat/)
    await expect(H.setConfig({ weather_unit: 'k' as never })).rejects.toThrow(/weather_unit/)
    await H.setConfig({ sections: ['dock', 'grid'] })
    expect(tv.commands.slice(-2)).toEqual([
      'cmd notification disallow_listener io.github.wingedpanther.cleanmytv.home/io.github.wingedpanther.cleanmytv.home.NowPlayingListener',
      'appops set io.github.wingedpanther.cleanmytv.home GET_USAGE_STATS default'
    ])
    await H.setConfig({ sections: ['nowplaying', 'recent', 'dock', 'grid'] })
    expect(tv.commands.slice(-2)).toEqual([
      'cmd notification allow_listener io.github.wingedpanther.cleanmytv.home/io.github.wingedpanther.cleanmytv.home.NowPlayingListener',
      // Recently used reads which apps the TV opened, so it gets usage access only while it's on.
      'appops set io.github.wingedpanther.cleanmytv.home GET_USAGE_STATS allow'
    ])
    // Screen time counts from the same usage events, so it keeps the access on without Recently used.
    await H.setConfig({ sections: ['screentime', 'dock', 'grid'] })
    expect(tv.commands.at(-1)).toBe('appops set io.github.wingedpanther.cleanmytv.home GET_USAGE_STATS allow')
    // Continue watching: the TV provider shows Home other apps' entries only with this. Never revoked.
    await H.setConfig({ sections: ['dock', 'watchnext', 'grid'] })
    expect(tv.commands.at(-1)).toBe('pm grant io.github.wingedpanther.cleanmytv.home android.permission.READ_TV_LISTINGS 2>/dev/null; echo listings-granted')
    const grants = tv.commands.filter((c) => c.includes('READ_TV_LISTINGS')).length
    await H.setConfig({ sections: ['dock', 'grid'] })
    expect(tv.commands.filter((c) => c.includes('READ_TV_LISTINGS'))).toHaveLength(grants)
  })

  it('gives Grid the access its blocks need, since Grid has no Sections list', async () => {
    const listener = 'io.github.wingedpanther.cleanmytv.home/io.github.wingedpanther.cleanmytv.home.NowPlayingListener'
    await H.setConfig({ layout: 'shelf', sections: ['dock', 'grid'] })
    expect(tv.commands.at(-1)).toBe('appops set io.github.wingedpanther.cleanmytv.home GET_USAGE_STATS default')
    // The usual blocks: Now playing, Continue watching and Screen time, though Sections has none of them.
    let from = tv.commands.length
    await H.setConfig({ layout: 'grid', grid_blocks: GRID_DEFAULT })
    expect(tv.commands.slice(from)).toEqual(expect.arrayContaining([
      `cmd notification allow_listener ${listener}`,
      'appops set io.github.wingedpanther.cleanmytv.home GET_USAGE_STATS allow',
      'pm grant io.github.wingedpanther.cleanmytv.home android.permission.READ_TV_LISTINGS 2>/dev/null; echo listings-granted'
    ]))
    // Blocks taken off take their access with them, as Sections does.
    from = tv.commands.length
    await H.setConfig({ grid_blocks: GRID_DEFAULT.filter((b) => b.id !== 'playing' && b.id !== 'screentime') })
    expect(tv.commands.slice(from)).toEqual(expect.arrayContaining([
      `cmd notification disallow_listener ${listener}`,
      'appops set io.github.wingedpanther.cleanmytv.home GET_USAGE_STATS default'
    ]))
    await H.setConfig({ layout: 'shelf', grid_blocks: GRID_DEFAULT })
  })

  it('reads every day of screen time 60 at a time, keeps only plain values, and saves CSV rows', async () => {
    tv.homeScreenTime = undefined
    expect(await H.screenTime()).toEqual({ allowed: false, today: '', first: '', days: [], names: {} })
    const today = '2026-11-23'
    const days = Array.from({ length: 130 }, (_, i) => ({
      day: addDays(today, -i),
      apps: { 'com.netflix.ninja': 3600 + i, 'bad;pkg': 5 },
      hours: [60, 'x'] as unknown as number[],
      s: { 'com.netflix.ninja': [2, 1800, 1795000000] }
    }))
    tv.homeScreenTime = { today, days }
    const before = tv.commands.length
    const st = await H.screenTime()
    // 130 days back: three pages of up to 60.
    expect(tv.commands.slice(before).filter((c) => c.includes('--method screentime'))).toHaveLength(3)
    expect(st.allowed).toBe(true)
    expect(st.first).toBe(addDays(today, -129))
    expect(st.days).toHaveLength(130)
    expect(st.days.at(-1)).toEqual({
      day: today, apps: { 'com.netflix.ninja': 3600 }, hours: [60, ...Array(23).fill(0)],
      stats: { 'com.netflix.ninja': { sessions: 2, longest: 1800, last: 1795000000 } }
    })
    const csv = screenTimeCsv(daysBetween(st.days, addDays(today, -1), today), (p) => (p === 'com.netflix.ninja' ? 'Netflix, "TV"' : p))
    expect(csv).toBe(`date,app,package,minutes,times_opened,longest_minutes\n${addDays(today, -1)},"Netflix, ""TV""",com.netflix.ninja,60,2,30\n${today},"Netflix, ""TV""",com.netflix.ninja,60,2,30\n`)
    expect((await H.screenTimeClear()).days).toEqual([])
    tv.homeScreenTime = undefined
  })

  it('turns the button service on for a screen time goal, and reads the names Home noted for inputs', async () => {
    await expect(H.setConfig({ screen_goal: 'x' as never })).rejects.toThrow(/screen_goal/)
    expect((await H.setConfig({ screen_goal: 800 })).screen_goal).toBe(720)
    expect(await H.setConfig({ screen_goal: 120, lock_screentime: true })).toMatchObject({ screen_goal: 120, lock_screentime: true })
    expect(tv.settings.get('enabled_accessibility_services')).toContain('io.github.wingedpanther.cleanmytv.home/')
    await H.setConfig({ screen_goal: 0, lock_screentime: false })
    const page = H.parseScreenTime(`Result: Bundle[{screentime=${JSON.stringify({ allowed: true, today: '2026-11-23', first: '2026-11-23', days: [], names: { 'cmtv_input.hw1': 'PS5', 'bad;key': 'x', 'cmtv_input.hw2': 3 } })}}]\n`)
    expect(page.names).toEqual({ 'cmtv_input.hw1': 'PS5' })
  })

  it('says to update Home when it is too old to keep screen time', () => {
    expect(() => H.parseScreenTime('Error: unknown method: screentime\n')).toThrow(/1\.13\.7/)
  })

  it('gives now playing its access on Android 8.0 through the listener setting (#139)', async () => {
    const mine = 'io.github.wingedpanther.cleanmytv.home/io.github.wingedpanther.cleanmytv.home.NowPlayingListener'
    tv.sdk = '26'
    tv.settings.set('enabled_notification_listeners', 'com.other/.Listener')
    try {
      await H.setConfig({ sections: ['nowplaying', 'dock', 'grid'] })
      expect(tv.settings.get('enabled_notification_listeners')).toBe(`com.other/.Listener:${mine}`)
      await H.setConfig({ sections: ['dock', 'grid'] })
      expect(tv.settings.get('enabled_notification_listeners')).toBe('com.other/.Listener')
    } finally {
      tv.sdk = undefined
      tv.settings.delete('enabled_notification_listeners')
    }
  })

  it('gives Home back to the stock launcher from CleanMyTV Home', async () => {
    expect((await L.useStock()).ok).toBe(true)
    expect(tv.home).toBe('com.google.android.apps.tv.launcherx/.home.HomeActivity')
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('enabled')
  })

  it('switches the stock launcher off when using an installed CleanMyTV Home (#27)', async () => {
    const r = await L.switchTo('io.github.wingedpanther.cleanmytv.home/.MainActivity')
    expect(r.ok).toBe(true)
    expect(tv.home).toBe('io.github.wingedpanther.cleanmytv.home/.MainActivity')
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('disabled')
  })

  it('switches setupwraith off only once CleanMyTV Home is Home (#33)', async () => {
    tv.packages.set(D.SETUPWRAITH, 'enabled')
    await L.useStock()
    let r = await D.apply({ listId: 'custom', disable: [D.SETUPWRAITH], enable: [] })
    expect(r.warnings.join('\n')).toMatch(/Kept on for now: com.google.android.tungsten.setupwraith/)
    expect(r.summary).toBe('Nothing switched off yet: com.google.android.tungsten.setupwraith stayed on for now. The notes below say why.')
    expect(tv.packages.get(D.SETUPWRAITH)).toBe('enabled')
    expect((await L.switchTo('io.github.wingedpanther.cleanmytv.home/.MainActivity')).ok).toBe(true)
    r = await D.apply({ listId: 'custom', disable: [D.SETUPWRAITH], enable: [] })
    expect(r.ok).toBe(true)
    expect(tv.packages.get(D.SETUPWRAITH)).toBe('disabled')
  })

  const instant = { sleep: async () => {}, portOpen: async () => true }

  it('restarts the TV, reconnects and finds the home screen running', async () => {
    const r = await bootCheck(instant)
    expect(r).toMatchObject({ ok: true, reconnected: true })
    expect(tv.commands).toContain('reboot')
    expect(T.getStatus().state).toBe('connected')
  })

  it('stops waiting for the TV when told to (D11)', async () => {
    const stops = await import('../src/main/stop')
    // The port never opens; Stop arrives while the app knocks.
    const r = await bootCheck({ sleep: async () => {}, portOpen: async () => { stops.stop('bootcheck'); return false } })
    expect(r).toMatchObject({ ok: false, reconnected: false })
    expect(r.summary).toMatch(/Stopped waiting/)
    expect((await T.connect(T.getStatus().host ?? '')).state).toBe('connected')
  })

  it('puts the stock launcher back when no home screen comes up after the restart', async () => {
    tv.crashing = ['io.github.wingedpanther.cleanmytv.home']
    const r = await bootCheck(instant)
    tv.crashing = []
    expect(r).toMatchObject({ ok: false, reconnected: true })
    expect(r.advice).toMatch(/switched com.google.android.apps.tv.launcherx back on/)
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('enabled')
    expect(tv.home).toBe('com.google.android.apps.tv.launcherx/.home.HomeActivity')
  })

  it('fails when the TV hands Home back to its own launcher at the restart (#149)', async () => {
    const was = tv.home
    tv.home = 'io.github.wingedpanther.cleanmytv.home/.MainActivity'
    tv.bootHome = 'com.google.android.apps.tv.launcherx/.home.HomeActivity'
    const r = await bootCheck(instant)
    tv.bootHome = undefined
    expect(r).toMatchObject({ ok: false, reconnected: true })
    expect(r.summary).toMatch(/gave Home back to com.google.android.apps.tv.launcherx/)
    expect(r.advice).toMatch(/switch com.google.android.apps.tv.launcherx off in Clean up/)
    tv.home = was
  })

  it("doesn't take Settings' FallbackHome for a home screen after the restart", async () => {
    tv.packages.set('com.android.tv.settings', 'enabled')
    tv.home = 'com.android.tv.settings/.FallbackHome'
    const r = await bootCheck(instant)
    tv.packages.delete('com.android.tv.settings')
    expect(r).toMatchObject({ ok: false, reconnected: true })
    expect(r.summary).toMatch(/Home resolves to com.android.tv.settings\/.FallbackHome/)
    expect(r.advice).toMatch(/switched com.google.android.apps.tv.launcherx back on/)
    expect(tv.home).toBe('com.google.android.apps.tv.launcherx/.home.HomeActivity')
  })

  it('says so when the TV does not come back after the restart', async () => {
    const r = await bootCheck({ sleep: async () => {}, portOpen: async () => false })
    expect(r).toMatchObject({ ok: false, reconnected: false })
    expect(T.getStatus().state).not.toBe('connected')
    expect((await T.connect(String(T.getStatus().host))).state).toBe('connected')
  })

  it('matches the frame rate on Android 12 and later, and hides it on older TVs', async () => {
    const host = String(T.getStatus().host)
    expect((await S.state()).matchFrameRate).toBe('null')
    expect((await S.matchFrameRate(2)).ok).toBe(true)
    expect(tv.commands).toContain('settings put secure match_content_frame_rate 2')
    expect((await S.state()).matchFrameRate).toBe('2')
    await expect(S.matchFrameRate(3)).rejects.toThrow()
    tv.sdk = '30'
    expect((await T.connect(host)).state).toBe('connected')
    expect((await S.state()).matchFrameRate).toBe('')
    await expect(S.matchFrameRate(1)).rejects.toThrow(/Android 12/)
    tv.sdk = undefined
    tv.settings.delete('match_content_frame_rate')
    expect((await T.connect(host)).state).toBe('connected')
  })

  it('refuses to install on Android older than 8 (#30), and installs on Android 8.0 (#139)', async () => {
    const host = String(T.getStatus().host)
    tv.sdk = '24'
    expect((await T.connect(host)).state).toBe('connected')
    const r = await H.install()
    expect(r.ok).toBe(false)
    expect(r.summary).toMatch(/needs Android 8 or newer, and this TV runs Android 7\.0 \(SDK 24\)/)
    expect((await H.status()).unsupported).toMatch(/Android 8/)
    // An Amlogic TX3 Mini calls itself 8.1.0 on an SDK 25 system.
    tv.sdk = '25'
    tv.release = '8.1.0'
    expect((await T.connect(host)).state).toBe('connected')
    expect((await H.status()).unsupported).toMatch(/calls itself Android 8\.1\.0, but its system is Android 7\.1 \(SDK 25\)/)
    tv.release = undefined
    tv.sdk = '26'
    expect((await T.connect(host)).state).toBe('connected')
    expect((await H.status()).unsupported).toBeUndefined()
    tv.sdk = undefined
    expect((await T.connect(host)).state).toBe('connected')
    expect((await H.status()).unsupported).toBeUndefined()
  })

  describe('a TV low on storage (#48)', () => {
    afterEach(() => { tv.freeKb = undefined; tv.cacheKb = undefined })

    it('clears the caches first when space is short, then installs', async () => {
      // The test APK is 100 KB, so the install wants 500 KB.
      tv.freeKb = 300; tv.cacheKb = 300000
      const before = tv.commands.length
      expect((await H.install()).ok).toBe(true)
      const cmds = tv.commands.slice(before)
      expect(cmds.indexOf('pm trim-caches 4096G')).toBeLessThan(cmds.findIndex((c) => c.startsWith('pm install')))
    })

    it('stops before uploading when clearing the caches is not enough, and says how much is needed', async () => {
      tv.freeKb = 300; tv.cacheKb = 100
      const before = tv.commands.length
      const r = await H.install()
      expect(r.ok).toBe(false)
      expect(r.summary).toMatch(/out of storage: it has 0.4 MB free and CleanMyTV Home needs about 0.5 MB.*Uninstall an app/)
      expect(tv.commands.slice(before).some((c) => c.startsWith('pm install') || c.includes('cmtv-home.apk.b64'))).toBe(false)
    })

    it('clears the caches and retries when pm install still runs out of space', async () => {
      // df says there's room, but pm wants more than that.
      tv.freeKb = 10100; tv.cacheKb = 50000
      const before = tv.commands.length
      expect((await H.install()).ok).toBe(true)
      expect(tv.commands.slice(before).filter((c) => c.startsWith('pm install -r'))).toHaveLength(2)
      expect(tv.commands).toContain('rm -f /data/local/tmp/cmtv-home.apk')
    })

    it('shows free space in TV extras and clears the caches from there', async () => {
      tv.freeKb = 200000; tv.cacheKb = 300000
      expect((await S.state()).storage).toEqual({ freeKb: 200000, totalKb: 5806884 })
      const r = await S.clearCaches()
      expect(r).toEqual({ ok: true, summary: "Cleared every app's cache: 293 MB back, 488 MB free now. Apps rebuild some of it as you use them.", warnings: [] })
      tv.freeKb = undefined
      expect((await S.state()).storage).toBeNull()
    })

    it('says so plainly when the retry fails too', async () => {
      tv.freeKb = 10100; tv.cacheKb = 0
      const r = await H.install()
      expect(r.ok).toBe(false)
      expect(r.summary).toMatch(/out of storage/)
      expect(r.warnings[0]).toMatch(/not enough space/)
    })
  })

})

describe('stock launchers other than Google\'s (#39)', () => {
  let tv: FakeTv
  let server: Server
  const OURS = 'io.github.wingedpanther.cleanmytv.home/.MainActivity'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    for (const p of ['com.tcl.cyberui', 'com.netflix.ninja', 'com.tcl.tguard']) tv.packages.set(p, 'enabled')
    tv.home = 'com.tcl.cyberui/.Launcher'
    tv.homeClaims = ['com.tcl.cyberui/.Launcher', 'com.android.tv.settings/.FallbackHome']
    tv.packages.set('com.android.tv.settings', 'enabled')
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('knows the vendor launchers upstream lists name', () => {
    expect(D.stockLaunchers()).toEqual(expect.arrayContaining(['com.tcl.cyberui', 'com.jamdeo.tv.vod', 'ru.sberdevices.starlauncher']))
    expect(D.stockLaunchers()).not.toContain('com.android.tv.settings')
  })

  it('makes CleanMyTV Home Home and leaves a vendor launcher on, then gives Home back to it', async () => {
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(tv.home).toBe(OURS)
    expect(tv.packages.get('com.tcl.cyberui')).toBe('enabled')
    // The launcher left on can still open itself at start (#200): its home screen is sent back to CleanMyTV Home.
    expect(tv.homeConfig.stock_redirect).toBe('com.tcl.cyberui')
    expect(r.summary).toMatch(/own launcher stays on/)
    expect((await H.leftHome(await L.useStock())).ok).toBe(true)
    expect(tv.home).toBe('com.tcl.cyberui/.Launcher')
    expect(tv.homeConfig.stock_redirect).toBe('')
  })

  it('takes a launcher no list names as the stock one, and remembers it for Undo', async () => {
    tv.packages.delete('com.tcl.cyberui')
    tv.packages.set('com.acme.home', 'enabled')
    tv.homeClaims.push('com.acme.home/.Main')
    tv.home = 'com.acme.home/.Main'
    expect((await H.install()).ok).toBe(true)
    expect(tv.home).toBe(OURS)
    expect(tv.packages.get('com.acme.home')).toBe('enabled')
    expect((await L.useStock()).ok).toBe(true)
    expect(tv.home).toBe('com.acme.home/.Main')
  })

  it("asks which launcher is the TV's own when Android's chooser can't tell, and uses the pick", async () => {
    tv.packages.set('com.acme.other', 'enabled')
    tv.homeClaims.push('com.acme.other/.Main')
    tv.home = 'android/com.android.internal.app.ResolverActivity'
    const r = await H.install()
    expect(r.ok).toBe(false)
    expect(r.stockChoices).toEqual(['com.acme.home', 'com.acme.other'])
    expect(tv.home).toBe('android/com.android.internal.app.ResolverActivity')
    await expect(H.install('com.netflix.ninja')).rejects.toThrow(/can't be Home/)
    expect((await H.install('com.acme.home')).ok).toBe(true)
    expect(tv.home).toBe(OURS)
    expect(tv.packages.get('com.acme.home')).toBe('enabled')
  })

  it('switches off a package added by hand, shows it in the list after, and restores it', async () => {
    const all = await D.tvPackages()
    expect(all.map((e) => e.pkg)).toContain('com.tcl.tguard')
    expect(all.map((e) => e.pkg)).not.toContain('com.android.tv.settings')
    expect((await D.apply({ listId: 'custom', disable: ['com.tcl.tguard'], enable: [] })).ok).toBe(true)
    expect(tv.packages.get('com.tcl.tguard')).toBe('disabled')
    const plan = await D.plan('custom')
    expect(plan.entries.find((e) => e.pkg === 'com.tcl.tguard')).toMatchObject({ added: true, state: 'disabled', recorded: 'enabled' })
    expect((await D.restore('custom')).ok).toBe(true)
    expect(tv.packages.get('com.tcl.tguard')).toBe('enabled')
  })
})

describe('Google TV 14, where setupwraith outranks the Home preference (#40)', () => {
  let tv: FakeTv
  let server: Server
  const OURS = 'io.github.wingedpanther.cleanmytv.home/.MainActivity'
  const LX = 'com.google.android.apps.tv.launcherx/.home.HomeActivity'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    for (const p of ['com.google.android.apps.tv.launcherx', D.SETUPWRAITH, 'com.android.tv.settings']) tv.packages.set(p, 'enabled')
    tv.home = LX
    tv.homeClaims = [LX, `${D.SETUPWRAITH}/.RecoveryActivity`, 'com.android.tv.settings/.FallbackHome']
    tv.homeOutranks = [LX, `${D.SETUPWRAITH}/.RecoveryActivity`]
    tv.wifiOwners = `cname=${D.SETUPWRAITH}`
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('leaves both on and says to re-join the Wi-Fi when the saved network belongs to setupwraith', async () => {
    const r = await H.install()
    expect(r.ok).toBe(false)
    expect(r.warnings.join('\n')).toMatch(/forget the network and join it again/)
    expect(tv.home).toBe(LX)
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('enabled')
    expect(tv.packages.get(D.SETUPWRAITH)).toBe('enabled')
  })

  it('switches setupwraith off itself once the Wi-Fi is the system\'s, so Home sticks', async () => {
    // Joined again after setup: the network in use is the system's, an old one is setupwraith's.
    tv.wifiOwners = 'WifiConfigManager - Configured networks Begin ----\n' +
      `- DSBLE ID: 0 SSID: "Old" PROVIDER-NAME: null\n cuid=10023 cname=${D.SETUPWRAITH}\n` +
      '* ID: 1 SSID: "Home" PROVIDER-NAME: null\n cuid=1000 cname=android.uid.system:1000\n' +
      'WifiConfigManager - Configured networks End ----\n'
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(r.warnings.join('\n')).toMatch(/One other saved Wi-Fi network from the TV's first setup went with setupwraith/)
    expect(tv.home).toBe(OURS)
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('disabled')
    expect(tv.packages.get(D.SETUPWRAITH)).toBe('disabled')
  })

  it('turns setupwraith back on when Home goes back to the stock launcher', async () => {
    expect((await L.useStock()).ok).toBe(true)
    expect(tv.home).toBe(LX)
    expect(tv.packages.get(D.SETUPWRAITH)).toBe('enabled')
  })

  it('puts both back when Home still does not stick', async () => {
    tv.homeOutranks = [LX, `${D.SETUPWRAITH}/.RecoveryActivity`, 'com.android.tv.settings/.FallbackHome']
    const r = await H.install()
    tv.homeOutranks = [LX, `${D.SETUPWRAITH}/.RecoveryActivity`]
    expect(r.ok).toBe(false)
    expect(tv.home).toBe(LX)
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('enabled')
    expect(tv.packages.get(D.SETUPWRAITH)).toBe('enabled')
  })
})

describe('theme files', () => {
  it('reads back what it writes and refuses anything else', () => {
    const t = { name: 'Neon / night', look: { accent: '#E5484D', columns: 8 } as never, wallpaper: null }
    expect(parseTheme(themeToFile(t))).toEqual({ name: 'Neon / night', look: { accent: '#E5484D' }, wallpaper: null })
    expect(themeFileName('Neon / night')).toBe('Neon - night.cmtvtheme')
    expect(() => parseTheme('{"look":{}}')).toThrow(/isn't a CleanMyTV theme/)
    expect(() => parseTheme('not json')).toThrow(/isn't a CleanMyTV theme/)
    expect(() => parseTheme('{"format":"cleanmytv-theme","version":2}')).toThrow(/newer CleanMyTV/)
    expect(() => parseTheme('{"format":"cleanmytv-theme","version":1,"wallpaper":"<script>"}')).toThrow(/damaged/)
  })

  it('built-in themes only carry valid look settings', () => {
    expect(new Set(BUILT_IN_THEMES.map((b) => b.id)).size).toBe(BUILT_IN_THEMES.length)
    expect(new Set(BUILT_IN_THEMES.map((b) => b.name)).size).toBe(BUILT_IN_THEMES.length)
    expect(BUILT_IN_THEMES.filter((b) => b.from === 'omarchy')).toHaveLength(17)
    for (const b of BUILT_IN_THEMES) {
      expect(H.clean(b.look as Record<string, unknown>)).toEqual(b.look)
      expect(Object.keys(b.look).every((k) => (THEME_KEYS as readonly string[]).includes(k))).toBe(true)
    }
  })
})

describe('launcher 1.4.0 settings', () => {
  it('takes icon styles, tile shapes, the intro and the app lock, and refuses bad values', () => {
    expect(H.clean({ icon_style: 'mono', tile_shape: 'squircle', intro: false, lock_on: true, lock_apps: ['com.netflix.ninja'], lock_for: '15', lock_show: 'hide', lock_system: false }))
      .toEqual({ icon_style: 'mono', tile_shape: 'squircle', intro: false, lock_on: true, lock_apps: ['com.netflix.ninja'], lock_for: '15', lock_show: 'hide', lock_system: false })
    expect(() => H.clean({ icon_style: 'neon' })).toThrow(/icon_style/)
    expect(() => H.clean({ lock_apps: ['not a package'] })).toThrow(/lock_apps/)
    expect(H.clean({ wallpaper_from: 'aurora:2' })).toEqual({ wallpaper_from: 'aurora:2' })
    expect(H.clean({ wallpaper_from: '' })).toEqual({ wallpaper_from: '' })
    expect(() => H.clean({ wallpaper_from: '../x:1' })).toThrow(/wallpaper_from/)
    expect(H.clean({ quick: ['panel', 'themes'] })).toEqual({ quick: ['panel', 'themes'] })
    expect(H.clean({ buttons: [{ code: 183, action: 'next_wallpaper' }] })).toEqual({ buttons: [{ code: 183, action: 'next_wallpaper' }] })
  })

  it('reads the lock and theme state the launcher reports, and never a PIN', () => {
    const cfg = H.parse('Result: Bundle[{config={"lock_pin_set":true,"themes_on_tv":28,"can_change_settings":false,"pin":"1234"}}]')
    expect(cfg.lock_pin_set).toBe(true)
    expect(cfg.themes_on_tv).toBe(28)
    expect(cfg.can_change_settings).toBe(false)
    expect(JSON.stringify(cfg)).not.toContain('1234')
  })

  it('takes the fireplace settings and keeps the volume in range', () => {
    expect(H.clean({ fire_wall: true, fire_sound: false, fire_wall_sound: true, fire_volume: 400 }))
      .toEqual({ fire_wall: true, fire_sound: false, fire_wall_sound: true, fire_volume: 100 })
    expect(H.clean({ quick: ['fireplace'], buttons: [{ code: 186, action: 'fireplace' }] })).toEqual({ quick: ['fireplace'], buttons: [{ code: 186, action: 'fireplace' }] })
  })

  it('takes Clean memory, the memory line, Mono glass and day and night times, in range', () => {
    expect(H.clean({ quick: ['memory'], buttons: [{ code: 186, action: 'memory' }], memory: true, tile_glass: 90, day_night: true, day_at: -5, night_at: 2000 }))
      .toEqual({ quick: ['memory'], buttons: [{ code: 186, action: 'memory' }], memory: true, tile_glass: 60, day_night: true, day_at: 0, night_at: 1439 })
    expect(() => H.clean({ day_night: 'yes' })).toThrow(/true or false/)
  })

  it('names a saved snapshot by local date and time, and has nothing to save before the first one (#92)', () => {
    expect(S.shotName(new Date(2026, 10, 1, 9, 5))).toBe('TV 2026-11-01 09.05.png')
    expect(S.lastScreenshot()).toBeNull()
  })

  it('takes names for the top bar buttons and All apps, trimmed, and nothing else (#67)', () => {
    expect(H.clean({ names: { inputs: '  Входы ', all_apps: 'Все приложения', wifi: '' } })).toEqual({ names: { inputs: 'Входы', all_apps: 'Все приложения' } })
    expect(H.clean({ names: { settings: 'x'.repeat(40) } }).names?.settings).toHaveLength(24)
    expect(() => H.clean({ names: { 'app:com.netflix.ninja': 'N' } })).toThrow(/names/)
    expect(() => H.clean({ names: ['Inputs'] })).toThrow(/names/)
  })

  it('takes Live TV on or off, and nothing but a boolean', () => {
    expect(H.clean({ live_tv: false })).toEqual({ live_tv: false })
    expect(() => H.clean({ live_tv: 'no' })).toThrow(/live_tv/)
  })

  it('only sends a PIN of 4 to 6 digits', async () => {
    for (const bad of ['123', '1234567', '12a4', '']) await expect(H.setLockPin(bad)).rejects.toThrow(/4 to 6 digits/)
  })
})

describe('Fire TV', () => {
  let tv: FakeTv
  let server: Server
  const AMAZON = 'com.amazon.tv.launcher'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    tv.manufacturer = 'Amazon'
    for (const p of [AMAZON, 'com.amazon.device.metrics', 'com.amazon.tv.ads']) tv.packages.set(p, 'enabled')
    tv.home = `${AMAZON}/.ui.HomeActivity_vNext`
    tv.homeClaims = [`${AMAZON}/.ui.HomeActivity_vNext`]
    // Fire OS answers Success to set-home-activity and keeps Home for Amazon's launcher.
    tv.homeStuck = true
    tv.protectedPkgs = [AMAZON, 'com.amazon.device.metrics']
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it("installs without trying to switch Amazon's launcher off, and sends its home screen back", async () => {
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(r.summary).toContain('Fire TV always opens')
    expect(tv.commands.some((c) => c.startsWith('pm disable-user'))).toBe(false)
    expect(tv.homeConfig.stock_redirect).toBe(AMAZON)
    expect(tv.settings.get('enabled_accessibility_services')).toContain('io.github.wingedpanther.cleanmytv.home/')
    expect(await H.status()).toMatchObject({ installed: true, isHome: true, fireTv: true })
  })

  it('says plainly when the TV protects what Clean up picked', async () => {
    const all = await D.apply({ listId: 'custom', disable: ['com.amazon.device.metrics'], enable: [], forceHome: true })
    expect(all.ok).toBe(true)
    expect(all.summary).toBe('Nothing switched off: the TV protects every package picked.')
    expect(all.warnings.join('\n')).toContain("The TV doesn't let this one be switched off")
    const some = await D.apply({ listId: 'custom', disable: ['com.amazon.device.metrics', 'com.amazon.tv.ads'], enable: [], forceHome: true })
    expect(some.summary).toBe('Disabled 1 of 1 package; the TV protects 1 more.')
    expect(tv.packages.get('com.amazon.tv.ads')).toBe('disabled')
  })

  it('stops the redirect when Home goes back to Amazon', async () => {
    expect((await H.leftHome(await L.useStock())).ok).toBe(true)
    expect(tv.homeConfig.stock_redirect).toBe('')
    expect((await H.status()).isHome).toBe(false)
  })
})

describe("Google TV's launcher kept on (#99)", () => {
  let tv: FakeTv
  let server: Server
  const LX = 'com.google.android.apps.tv.launcherx'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    tv.settings.set('default_input_method', 'com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME')
    for (const p of [LX, 'com.google.android.inputmethod.latin', 'com.google.android.tungsten.setupwraith']) tv.packages.set(p, 'enabled')
    tv.home = `${LX}/.home.HomeActivity`
    tv.homeClaims = [`${LX}/.home.HomeActivity`]
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('keeps it on, and Clean up and a reinstall leave it on', async () => {
    expect((await H.install()).ok).toBe(true)
    expect(tv.packages.get(LX)).toBe('disabled')
    const kept = await H.keepGoogleLauncher(true)
    expect(kept.ok).toBe(true)
    expect(tv.packages.get(LX)).toBe('enabled')
    expect(tv.homeConfig.stock_redirect).toBe(LX)
    // launcherx takes Home back from the preference; the redirect covers it.
    tv.homeOutranks = [`${LX}/.home.HomeActivity`]
    tv.home = `${LX}/.home.HomeActivity`
    expect(await H.status()).toMatchObject({ isHome: true, googleKept: true, googleLauncher: LX })
    const r = await D.apply({ listId: 'custom', disable: [LX], enable: [] })
    expect(tv.packages.get(LX)).toBe('enabled')
    expect(r.warnings.join('\n')).toContain("You chose to keep Google TV's launcher on")
    const before = tv.commands.length
    expect((await H.install()).ok).toBe(true)
    expect(tv.commands.slice(before).some((c) => c === `pm disable-user --user 0 ${LX}`)).toBe(false)
    expect(tv.homeConfig.stock_redirect).toBe(LX)
  })

  it('switches it off again with the usual handover', async () => {
    tv.homeOutranks = undefined
    expect((await H.keepGoogleLauncher(false)).ok).toBe(true)
    expect(tv.packages.get(LX)).toBe('disabled')
    expect(tv.homeConfig.stock_redirect).toBe('')
    expect((await H.status()).googleKept).toBe(false)
  })

  it("keeps the keyboard in use on, whatever the list says", async () => {
    const r = await D.apply({ listId: 'custom', disable: ['com.google.android.inputmethod.latin'], enable: [] })
    expect(tv.packages.get('com.google.android.inputmethod.latin')).toBe('enabled')
    expect(r.warnings.join('\n')).toContain("It's the TV's keyboard")
  })

  it('keeps apps that carry a keyboard on, and tells Home the keyboard in use (#98)', async () => {
    const TTS = 'com.google.android.tts'
    tv.packages.set(TTS, 'enabled')
    tv.imes = [
      'com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME',
      'com.google.android.tv.remote.service/.ImeBridgeService',
      `${TTS}/com.google.android.apps.tv.tts.googletts.settings.asr.voiceime.VoiceInputMethodService`
    ]
    tv.packages.set('com.google.android.tv.remote.service', 'enabled')
    const r = await D.apply({ listId: 'custom', disable: [TTS, 'com.google.android.tv.remote.service'], enable: [] })
    expect(tv.packages.get(TTS)).toBe('enabled')
    expect(tv.packages.get('com.google.android.tv.remote.service')).toBe('disabled')
    expect(r.warnings.join('\n')).toContain(`Kept on: ${TTS}. It carries a keyboard`)
    expect(tv.homeKeyboard).toBe('com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME')
  })
})

describe("a stick that restarts when Google TV's launcher goes off (#132)", () => {
  let tv: FakeTv
  let server: Server
  const LX = 'com.google.android.apps.tv.launcherx'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    tv.manufacturer = 'SkyworthDigital'
    tv.device = 'CXR'
    tv.packages.set(LX, 'enabled')
    tv.home = `${LX}/.home.HomeActivity`
    tv.homeClaims = [`${LX}/.home.HomeActivity`]
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('installs with the launcher left on, and nothing switches it off later', async () => {
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(r.summary).toContain('This TV restarts')
    expect(tv.homeConfig.stock_redirect).toBe(LX)
    expect((await H.keepGoogleLauncher(false)).ok).toBe(false)
    await D.apply({ listId: 'custom', disable: [LX], enable: [] })
    expect((await L.switchTo('io.github.wingedpanther.cleanmytv.home/.MainActivity')).ok).toBe(true)
    expect(tv.commands.some((c) => c.includes(`disable-user --user 0 ${LX}`))).toBe(false)
    expect(tv.packages.get(LX)).toBe('enabled')
  })
})

describe("Skyworth's key service with a second user on the TV", () => {
  let tv: FakeTv
  let server: Server
  const LX = 'com.google.android.apps.tv.launcherx'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    tv.manufacturer = 'Skyworth'
    tv.device = 'SKW_8R40'
    tv.packages.set(LX, 'enabled')
    tv.packages.set('com.smartdevice.global.service', 'enabled')
    tv.home = `${LX}/.home.HomeActivity`
    tv.homeClaims = [`${LX}/.home.HomeActivity`]
    tv.users = 2
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('counts the users pm lists', () => {
    expect(needsForUsers('Users:\n\tUserInfo{0:Owner:c13} running\n')).toBe(false)
    expect(needsForUsers('Users:\n\tUserInfo{0:Owner:c13} running\n\tUserInfo{10:Kids:410}\n')).toBe(true)
    expect(needsForUsers('')).toBe(false)
  })

  it("keeps Google TV's launcher on, and nothing switches it off later", async () => {
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(r.summary).toContain('more than one user profile')
    expect(tv.homeConfig.stock_redirect).toBe(LX)
    expect(tv.packages.get(LX)).toBe('enabled')
    expect((await H.keepGoogleLauncher(false)).summary).toContain('more than one user profile')
    const applied = await D.apply({ listId: 'custom', disable: [LX], enable: [] })
    expect(applied.warnings.join(' ')).toContain("This TV needs Google TV's launcher")
    expect((await L.switchTo('io.github.wingedpanther.cleanmytv.home/.MainActivity')).ok).toBe(true)
    expect(tv.commands.some((c) => c.includes(`disable-user --user 0 ${LX}`))).toBe(false)
    expect(tv.packages.get(LX)).toBe('enabled')
  })
})

describe("Skyworth's key service, switched off before the second user was found", () => {
  let tv: FakeTv
  let server: Server
  const LX = 'com.google.android.apps.tv.launcherx'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    tv.manufacturer = 'Skyworth'
    tv.device = 'SKW_9R52'
    tv.packages.set(LX, 'disabled')
    tv.packages.set('com.smartdevice.global.service', 'enabled')
    tv.packages.set('io.github.wingedpanther.cleanmytv.home', 'enabled')
    tv.home = 'io.github.wingedpanther.cleanmytv.home/.MainActivity'
    tv.homeClaims = [`${LX}/.home.HomeActivity`, 'io.github.wingedpanther.cleanmytv.home/.MainActivity']
    tv.users = 2
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('turns the launcher back on and sends its home screen back', async () => {
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(tv.packages.get(LX)).toBe('enabled')
    expect(tv.homeConfig.stock_redirect).toBe(LX)
  })
})

describe('Skyworth with one user', () => {
  let tv: FakeTv
  let server: Server
  const LX = 'com.google.android.apps.tv.launcherx'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    tv.manufacturer = 'Skyworth'
    tv.device = 'SKW_7T861'
    tv.packages.set(LX, 'enabled')
    tv.packages.set('com.smartdevice.global.service', 'enabled')
    tv.home = `${LX}/.home.HomeActivity`
    tv.homeClaims = [`${LX}/.home.HomeActivity`]
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('hands Home over as usual', async () => {
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(tv.packages.get(LX)).toBe('disabled')
    expect(tv.homeConfig.stock_redirect ?? '').toBe('')
  })
})

describe('keyboards', () => {
  it("reads the keyboards' packages, leaving out the phone remote", () => {
    expect(keyboardPackages('com.tcl.inputmethod.international/.T_IME\ncom.google.android.tv.remote.service/.ImeBridgeService\n\ngarbage line\n'))
      .toEqual(['com.tcl.inputmethod.international'])
  })
})

describe('a HOME entry without DEFAULT, next to a second launcher (upstream #4068)', () => {
  let tv: FakeTv
  let server: Server
  const LAUNCHERX = 'com.google.android.apps.tv.launcherx/.home.HomeActivity'
  const PROJECTIVY = 'com.spocky.projengmenu/.ui.home.MainActivity'
  const OTA = 'com.telink.lt/.BtOtaUpdate'
  const MAIN = 'io.github.wingedpanther.cleanmytv.home/.MainActivity'
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    for (const c of [LAUNCHERX, PROJECTIVY, OTA]) tv.packages.set(c.split('/')[0], 'enabled')
    tv.home = LAUNCHERX
    tv.homeClaims = [LAUNCHERX, PROJECTIVY]
    tv.homeNonDefault = OTA
    tv.homeOutranks = [LAUNCHERX]
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), () => {})
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('checks where Home landed without deleting the choice it just made', async () => {
    const r = await H.install()
    expect(r.ok).toBe(true)
    expect(tv.home).toBe(MAIN)
    expect(await T.homeComponent()).toBe(MAIN)
    expect(tv.home).toBe(MAIN)
    expect((await H.status()).isHome).toBe(true)
  })

  it('never offers the firmware updater as a launcher', async () => {
    expect(await L.otherLaunchers()).toEqual(['com.spocky.projengmenu'])
  })

  it('falls back to the plain query on Android 9, which has no --query-flags and keeps the old behaviour', async () => {
    const host = String(T.getStatus().host)
    tv.sdk = '28'
    expect((await T.connect(host)).state).toBe('connected')
    expect(await T.homeComponent()).toBe('android/com.android.internal.app.ResolverActivity')
    tv.sdk = undefined
  })
})

describe('another launcher as Home, without CleanMyTV Home on the TV (#186)', () => {
  let tv: FakeTv
  let server: Server
  const LAUNCHERX = 'com.google.android.apps.tv.launcherx/.home.HomeActivity'
  const PROJECTIVY = 'com.spocky.projengmenu/.ui.home.MainActivity'
  beforeAll(async () => {
    tv = newTv()
    for (const c of [LAUNCHERX, PROJECTIVY]) tv.packages.set(c.split('/')[0], 'enabled')
    tv.home = LAUNCHERX
    tv.homeClaims = [LAUNCHERX, PROJECTIVY]
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), () => {})
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('makes Projectivy Home with Google TV\'s launcher off, and gives Home back again', async () => {
    expect((await H.status()).otherHome).toBeUndefined()
    const r = await L.useOther('com.spocky.projengmenu')
    expect(r.ok).toBe(true)
    expect(r.summary).toMatch(/Give Home back/)
    expect(tv.home).toBe(PROJECTIVY)
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('disabled')
    expect(await H.status()).toMatchObject({ installed: false, isHome: false, otherHome: 'com.spocky.projengmenu' })
    expect((await L.useStock()).ok).toBe(true)
    expect(tv.home).toBe(LAUNCHERX)
    expect(tv.packages.get('com.google.android.apps.tv.launcherx')).toBe('enabled')
    expect((await H.status()).otherHome).toBeUndefined()
  })
})
