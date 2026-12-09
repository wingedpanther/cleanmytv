import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Server } from 'node:net'
import { configurePaths } from '../src/main/paths'
import * as T from '../src/main/tv'
import * as D from '../src/main/debloat'
import * as H from '../src/main/home'
import * as S from '../src/main/storage'
import * as B from '../src/main/backup'
import { fullReport, reportConfig, uninstalledForUser } from '../src/main/report'
import { tellHome } from '../src/main/switchedoff'
import { adbClosed, privateDns } from '../src/main/system'
import { FakeTv, newTv, startFakeAdbd } from './fake-adbd'

const home = mkdtempSync(join(tmpdir(), 'cytv-test-'))
process.env.HOME = home
process.env.USERPROFILE = home
configurePaths(resolve('resources'), join(home, 'data'))

const OURS = 'io.github.wingedpanther.cleanmytv.home'
const MB = 1024 * 1024

// As Android 14 prints it once the daily measurement has run (DiskStatsService.reportCachedValues).
const DISKSTATS = `Latency: 1ms [512B Data Write]
Data-Free: 8131144K / 10167132K total = 79% free
App Size: 300000000
App Data Size: 120000000
App Cache Size: 50000000
Package Names: ["com.netflix.ninja","com.sony.dtv.promos","com.google.android.youtube.tv","com.gone.app"]
App Sizes: [${120 * MB},${30 * MB},${150 * MB},${1 * MB}]
App Data Sizes: [${200 * MB},${2 * MB},${40 * MB},0]
Cache Sizes: [${10 * MB},${1 * MB},${90 * MB},0]
`

describe('reading what takes the space', () => {
  it("reads diskstats' per-app sizes, and nothing from a TV that hasn't measured yet", () => {
    const apps = S.parseDiskstats(DISKSTATS)
    expect(apps).toHaveLength(4)
    expect(apps?.[2]).toEqual({ pkg: 'com.google.android.youtube.tv', app: 150 * MB, data: 40 * MB, cache: 90 * MB })
    expect(S.parseDiskstats('Data-Free: 8131144K / 10167132K total = 79% free\n')).toBeNull()
    expect(S.parseDiskstats('Package Names: ["a.b"]\nApp Sizes: [1,2]\n')).toBeNull()
    expect(S.parseDiskstats('Package Names: ["a.b"\nApp Sizes: [1]\n')).toBeNull()
    // Older Android has no data sizes: the code still counts.
    expect(S.parseDiskstats('Package Names: ["a.b","bad;name"]\nApp Sizes: [5,6]\nCache Sizes: [1]\n')).toEqual([{ pkg: 'a.b', app: 5, data: 0, cache: 0 }])
  })

  it('finds system apps that carry an update, from their code in /data/app', () => {
    const list = [
      'package:/data/app/~~5y-qjepkhZFH29rRqKq47Q==/com.android.vending-zZjhA3M4JwFwA5o0KeCXlg==/base.apk=com.android.vending',
      'package:/system/priv-app/Settings/Settings.apk=com.android.tv.settings',
      'package:/product/app/YouTube/YouTube.apk=com.google.android.youtube.tv',
      'package:/data/app/com.google.android.youtube.tv-1/base.apk=com.google.android.youtube.tv'
    ].join('\n')
    expect([...S.updatedSystemApps(list)].sort()).toEqual(['com.android.vending', 'com.google.android.youtube.tv'])
  })

  it("reads the du loop's sizes in KB", () => {
    expect(S.parseCodeSizes('56044 com.google.android.youtube.tv\n 2068 io.github.cmtvdemo.files\n\nx y z\n')).toEqual(new Map([
      ['com.google.android.youtube.tv', 56044 * 1024], ['io.github.cmtvdemo.files', 2068 * 1024]
    ]))
  })
})

describe('a report for an issue', () => {
  it('leaves secrets out of Home settings and hides where the owner lives', () => {
    const cfg = reportConfig({ accent: '#E5484D', pin_focus: true, lock_pin_set: true, lock_pin: '1234', api_token: 'abc', greeting: 'Sam', weather_place: 'Dublin', weather_lat: 53.3, weather_lon: 0 })
    expect(cfg).toEqual({ accent: '#E5484D', pin_focus: true, lock_pin_set: true, greeting: '(hidden)', weather_place: '(hidden)', weather_lat: '(hidden)', weather_lon: 0 })
  })

  it('lists packages uninstalled for user 0', () => {
    expect(uninstalledForUser('package:a.b\npackage:c.d\npackage:e.f\n', 'package:c.d\n')).toEqual(['a.b', 'e.f'])
  })
})

describe('on a TV', () => {
  let tv: FakeTv
  let server: Server
  let port: number
  beforeAll(async () => {
    tv = newTv()
    tv.maxData = 256 * 1024
    tv.freeKb = 400_000
    for (const p of ['com.google.android.apps.tv.launcherx', 'com.netflix.ninja', 'com.sony.dtv.promos', 'com.sony.dtv.analytics', 'com.google.android.youtube.tv', OURS]) tv.packages.set(p, 'enabled')
    tv.packages.set('com.google.android.apps.tv.launcherx', 'disabled')
    tv.home = `${OURS}/.MainActivity`
    tv.homeClaims = [`${OURS}/.MainActivity`, 'com.google.android.apps.tv.launcherx/.home.HomeActivity']
    tv.homeConfig = { accent: '#E5484D', greeting: 'Sam', order: ['com.netflix.ninja'], stock_redirect: '', lock_on: true }
    tv.updatedSystem = new Map([['com.sony.dtv.promos', 30_000], ['com.google.android.youtube.tv', 150_000]])
    tv.uninstalledForUser = ['com.sony.dtv.gone']
    tv.logcat = '11-21 12:00:00.000  100  100 I Wifi: connected to 192.168.1.20\n'
    T.init(join(home, 'data', 'adbkey'), () => {})
    ;({ server, port } = await startFakeAdbd(tv))
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('tells CleanMyTV Home what Clean up keeps off, and says what came back after a system update', async () => {
    expect((await D.apply({ listId: 'custom', disable: ['com.sony.dtv.promos', 'com.sony.dtv.analytics', 'com.acme.bloat'], enable: [] })).ok).toBe(false)
    await tellHome()
    expect(tv.homeConfig.switched_off).toEqual(['com.acme.bloat', 'com.sony.dtv.analytics', 'com.sony.dtv.promos'])
    expect((await D.switchedOff()).back).toEqual([])

    tv.packages.set('com.sony.dtv.promos', 'enabled')
    expect((await D.switchedOff()).back).toEqual([{ listId: 'custom', packages: ['com.sony.dtv.promos'] }])
    const sets = tv.commands.length
    await tellHome()
    // The list didn't change, so Home isn't told again.
    expect(tv.commands.slice(sets).some((c) => c.includes('set64'))).toBe(false)
  })

  it('asks before setting a Private DNS host that does not answer on 853, and sets it when told to', async () => {
    const r = await privateDns('dns.example.org', false, async () => false)
    expect(r.ok).toBe(false)
    expect(r.dnsUnanswered).toBe('dns.example.org')
    expect(tv.settings.get('private_dns_specifier')).toBeUndefined()
    expect((await privateDns('dns.example.org', true, async () => false)).ok).toBe(true)
    expect(tv.settings.get('private_dns_specifier')).toBe('dns.example.org')
    expect(tv.settings.get('private_dns_mode')).toBe('hostname')
    expect((await privateDns(null)).ok).toBe(true)
  })

  it('accepts switched_off as package names only', () => {
    expect(H.clean({ switched_off: ['a.b', 'a.b', 'c.d'] })).toEqual({ switched_off: ['a.b', 'c.d'] })
    expect(() => H.clean({ switched_off: ['rm -rf'] })).toThrow(/switched_off/)
  })

  it('backs up the clean-up and Home settings, and restores them on a reset TV', async () => {
    const data = await B.make('9.9.9')
    expect(data.tv).toEqual({ manufacturer: 'Sony', model: 'BRAVIA 4K VH2', device: 'BRAVIA_VH2', android: '12' })
    expect(data.cleanup).toEqual([{ list: 'custom', switched_off: ['com.sony.dtv.promos', 'com.sony.dtv.analytics', 'com.acme.bloat'] }])
    expect(data.home).toMatchObject({ accent: '#E5484D', order: ['com.netflix.ninja'], lock_on: true })
    for (const k of ['stock_redirect', 'switched_off', 'has_wallpaper', 'configured', 'lock_pin_set']) expect(data.home).not.toHaveProperty(k)

    // A factory reset: everything on again and Home back to its defaults.
    tv.packages.set('com.sony.dtv.analytics', 'enabled')
    tv.homeConfig = { accent: '#4CAF50' }
    const file = join(home, 'backup.json')
    writeFileSync(file, JSON.stringify(data))
    const preview = await B.open(file)
    expect(preview).toMatchObject({ file: 'backup.json', tv: 'Sony BRAVIA 4K VH2', otherModel: false, home: 'apply', missing: ['com.acme.bloat'] })
    expect(preview.switchOff.sort()).toEqual(['com.sony.dtv.analytics', 'com.sony.dtv.promos'])

    const r = await B.restore()
    expect(r.ok).toBe(true)
    expect(tv.packages.get('com.sony.dtv.promos')).toBe('disabled')
    expect(tv.packages.get('com.sony.dtv.analytics')).toBe('disabled')
    expect(tv.homeConfig).toMatchObject({ accent: '#E5484D', order: ['com.netflix.ninja'] })
    // The PIN never leaves a TV, so the lock stays off on one that has none.
    expect(tv.homeConfig.lock_on).toBeUndefined()
    expect(r.warnings.join(' ')).toMatch(/app lock stays off/)
  })

  it('restores a backup from another model with only what this TV has (D25)', async () => {
    const file = join(home, 'tcl.json')
    const data = { ...(await B.make('9.9.9')), tv: { manufacturer: 'TCL', model: '55C755', device: 'G10', android: '11' },
      cleanup: [{ list: 'tcl-only-list', switched_off: ['com.sony.dtv.promos', 'com.tcl.bloat'] }] }
    writeFileSync(file, JSON.stringify(data))
    tv.packages.set('com.sony.dtv.promos', 'enabled')
    const preview = await B.open(file)
    expect(preview).toMatchObject({ otherModel: true, switchOff: ['com.sony.dtv.promos'], missing: ['com.tcl.bloat'] })
    const r = await B.restore()
    expect(r.ok).toBe(true)
    expect(tv.packages.get('com.sony.dtv.promos')).toBe('disabled')
    expect(tv.commands.some((c) => c.includes('com.tcl.bloat'))).toBe(false)
  })

  it('warns about a backup from another model and refuses files that are not backups', async () => {
    const file = join(home, 'other.json')
    writeFileSync(file, JSON.stringify({ ...(await B.make('9.9.9')), tv: { manufacturer: 'TCL', model: '55C755', device: 'G10', android: '11' } }))
    expect((await B.open(file)).otherModel).toBe(true)
    expect(() => B.parseBackup('{"kind":"something"}')).toThrow(/not a CleanMyTV backup/)
    expect(() => B.parseBackup('nope')).toThrow(/not a CleanMyTV backup/)
    const odd = B.parseBackup(JSON.stringify({ kind: 'cleanmytv-tv-backup', version: 1, cleanup: [{ list: '../x', switched_off: ['a.b'] }, { list: 'custom', switched_off: ['a.b', 'x;reboot'] }], home: { accent: 'red', columns: 5 } }))
    expect(odd.cleanup).toEqual([{ list: 'custom', switched_off: ['a.b'] }])
    expect(odd.home).toEqual({ columns: 5 })
  })

  it('saves a report with the TV, Home settings and logs, without addresses or the greeting', async () => {
    tv.homeConfig = { ...tv.homeConfig, power_on_notes: ['12-08 07:01:02 power on: nothing to go back to, the screen went off away from an input'] }
    const text = await fullReport('9.9.9')
    // Home's own power-on notes get their own lines, out of the settings (#94).
    expect(text).toMatch(/Power on, what Home did lately:\n12-08 07:01:02 power on: nothing to go back to/)
    expect(text).not.toMatch(/"power_on_notes"/)
    expect(text).toMatch(/Build fingerprint: Sony\/BRAVIA_VH2/)
    expect(text).toMatch(/Uninstalled for user 0 \(1\):\ncom\.sony\.dtv\.gone/)
    expect(text).toMatch(/custom \(3\): com\.sony\.dtv\.promos, com\.sony\.dtv\.analytics, com\.acme\.bloat/)
    expect(text).toMatch(/CleanMyTV Home: 1\.0\.0/)
    expect(text).toMatch(/"greeting": "\(hidden\)"/)
    expect(text).toMatch(/mCurrentFocus=Window/)
    expect(text).toMatch(/This session's activity:/)
    expect(text).toMatch(/I Wifi: connected to x\.x\.x\.x/)
    expect(text).not.toMatch(/127\.0\.0\.1|192\.168|Sam/)
  })

  it('measures the apps, biggest first, and takes the update off a switched-off system app', async () => {
    tv.packages.set('com.sony.dtv.promos', 'disabled')
    tv.diskstats = DISKSTATS
    const sizes = await S.sizes()
    expect(sizes.source).toBe('diskstats')
    expect(sizes.apps.map((a) => a.pkg)).toEqual(['com.netflix.ninja', 'com.google.android.youtube.tv', 'com.sony.dtv.promos'])
    expect(sizes.apps[2]).toMatchObject({ state: 'disabled', updated: true })
    expect(sizes.storage?.freeKb).toBe(400_000)

    await expect(S.removeUpdate('com.google.android.youtube.tv')).rejects.toThrow(/is on/)
    await expect(S.removeUpdate('com.sony.dtv.analytics')).rejects.toThrow(/no update to remove/)
    const r = await S.removeUpdate('com.sony.dtv.promos')
    expect(r).toMatchObject({ ok: true, summary: expect.stringMatching(/29 MB back/) })
    expect(tv.commands).toContain('pm uninstall-system-updates com.sony.dtv.promos')
    expect(tv.packages.get('com.sony.dtv.promos')).toBe('disabled')

    tv.diskstats = undefined
    expect((await S.sizes()).source).toBe('code')
  })

  it('takes the update off with uninstall on Android 9, where the system version stays', async () => {
    tv.sdk = '28'
    tv.updatedSystem!.set('com.sony.dtv.analytics', 10_000)
    const r = await S.removeUpdate('com.sony.dtv.analytics')
    expect(r.ok).toBe(true)
    expect(tv.commands).toContain('pm uninstall com.sony.dtv.analytics')
    expect(tv.packages.get('com.sony.dtv.analytics')).toBe('disabled')
    tv.sdk = undefined
  })

  it('keeps nothing off after Restore, so nothing came back, and keeps a package added by hand in the list', async () => {
    tv.packages.set('com.acme.bloat', 'enabled')
    expect((await D.apply({ listId: 'custom', disable: ['com.acme.bloat'], enable: [] })).ok).toBe(true)
    await tellHome()
    expect(tv.homeConfig.switched_off).toContain('com.acme.bloat')
    expect((await D.restore('custom')).ok).toBe(true)
    expect(await D.switchedOff()).toEqual({ off: [], back: [] })
    await tellHome()
    expect(tv.homeConfig.switched_off).toEqual([])
    const plan = await D.plan('custom')
    expect(plan.entries.find((e) => e.pkg === 'com.acme.bloat')).toMatchObject({ added: true })
  })

  it('saves a report with only the computer when no TV is connected', async () => {
    T.disconnect()
    const text = await fullReport('9.9.9')
    expect(text).toMatch(/^CleanMyTV report/)
    expect(text).toMatch(/No TV was connected/)
    expect(text).not.toMatch(/TV log/)
  })
})

describe('the debug port check on Finish (D19)', () => {
  const answers = (ports: Record<number, string>) => async (_h: string, port: number): Promise<string> => ports[port] ?? 'silent'
  it('calls a refused or silent 5555 closed when the TV answers elsewhere', async () => {
    expect((await adbClosed('10.0.0.5', answers({ 5555: 'refused' }))).closed).toBe(true)
    expect((await adbClosed('10.0.0.5', answers({ 8009: 'open' }))).closed).toBe(true)
    expect((await adbClosed('10.0.0.5', answers({ 6466: 'refused' }))).closed).toBe(true)
  })
  it('says open when 5555 answers, and that the TV looks off when nothing does', async () => {
    expect((await adbClosed('10.0.0.5', answers({ 5555: 'open' }))).closed).toBe(false)
    const off = await adbClosed('10.0.0.5', answers({}))
    expect(off.closed).toBe(false)
    expect(off.message).toMatch(/didn't answer at all/)
    expect((await adbClosed('10.0.0.5', answers({ 5555: 'EHOSTUNREACH' }))).message).toMatch(/EHOSTUNREACH/)
  })
})

describe('platform-tools is one pinned release (D13)', () => {
  it('names a release, not latest, with a SHA-256 for each OS', async () => {
    const { PLATFORM_TOOLS } = await import('../src/main/toolchain')
    expect(PLATFORM_TOOLS.version).toMatch(/^\d+\.\d+\.\d+$/)
    for (const os of ['darwin', 'linux', 'win'] as const) expect(PLATFORM_TOOLS.sha256[os]).toMatch(/^[0-9a-f]{64}$/)
  })
  it('keeps a download whose SHA-256 matches and deletes one that does not', async () => {
    const { checkSha256 } = await import('../src/main/toolchain')
    const dir = mkdtempSync(join(tmpdir(), 'cytv-sha-'))
    const file = join(dir, 'a.zip')
    writeFileSync(file, 'hello')
    expect(() => checkSha256(file, '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824')).not.toThrow()
    expect(() => checkSha256(file, '0'.repeat(64))).toThrow(/didn't match/)
    expect(existsSync(file)).toBe(false)
  })
})

describe('running a tool (D10)', () => {
  it('stops one that runs past its time, and says how long it had', async () => {
    const { run } = await import('../src/main/toolchain')
    const started = Date.now()
    await expect(run('test', process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], { quiet: true, timeoutMs: 300 })).rejects.toThrow(/did not finish within 0 s/)
    expect(Date.now() - started).toBeLessThan(5000)
    expect((await run('test', process.execPath, ['-e', 'console.log("hi")'], { quiet: true, timeoutMs: 10000 })).out.trim()).toBe('hi')
  })
})
