import { execFileSync } from 'node:child_process'
import { createHash, generateKeyPairSync, publicDecrypt, constants, randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { androidPublicKey, loadKeys, sign } from '../src/main/adb/keys'
import { configurePaths } from '../src/main/paths'
import * as T from '../src/main/tv'
import * as D from '../src/main/debloat'
import { guidedList } from '../src/shared/api'
import { decodeAndroidKey, FakeTv, newTv, startFakeAdbd } from './fake-adbd'
import type { Server } from 'node:net'

const home = mkdtempSync(join(tmpdir(), 'cytv-test-'))
process.env.HOME = home
process.env.USERPROFILE = home
configurePaths(resolve('resources'), join(home, 'data'))
const UPSTREAM = process.env.UPSTREAM_DIR

describe('adb keys', () => {
  it('encodes the public key the way adbd reads it', () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, publicExponent: 65537 })
    const pub = androidPublicKey(privateKey)
    const { key, n0inv, raw, words } = decodeAndroidKey(pub)
    expect(words).toBe(64)
    // n0inv * n[0] == -1 mod 2^32
    const n0 = BigInt(raw.readUInt32LE(8))
    expect((BigInt(n0inv) * n0) % (1n << 32n)).toBe((1n << 32n) - 1n)
    const token = randomBytes(20)
    const sig = sign({ path: '', priv: privateKey, pub }, token)
    const digest = Buffer.from('3021300906052b0e03021a05000414', 'hex')
    expect(publicDecrypt({ key, padding: constants.RSA_PKCS1_PADDING }, sig).equals(Buffer.concat([digest, token]))).toBe(true)
  })
})

describe('talking to a TV', () => {
  let tv: FakeTv
  let server: Server
  let port: number
  let prompts = 0

  beforeAll(async () => {
    tv = newTv()
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), (s) => { if (s.state === 'waiting-auth') prompts++ })
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('asks the TV once, then reconnects with the trusted key', async () => {
    const s = await T.connect(`127.0.0.1:${port}`)
    expect(s.state).toBe('connected')
    expect(s.probe?.model).toBe('BRAVIA 4K VH2')
    expect(prompts).toBe(1)
    T.disconnect()
    const again = await T.connect(`127.0.0.1:${port}`)
    expect(again.state).toBe('connected')
    expect(prompts).toBe(1)
    expect(T.host()).toBe('127.0.0.1')
  })

  it('keeps the newer TV when an older connect finishes after it (D3)', async () => {
    const slow = newTv()
    slow.trusted = [...tv.trusted]
    slow.cnxnDelayMs = 400
    const other = await startFakeAdbd(slow)
    try {
      const late = T.connect(`127.0.0.1:${other.port}`)
      await new Promise((r) => setTimeout(r, 50))
      const now = await T.connect(`127.0.0.1:${port}`)
      expect(now.state).toBe('connected')
      await late
      expect(T.getStatus()).toMatchObject({ state: 'connected', host: `127.0.0.1:${port}` })
      await T.sh('test', 'echo which-tv')
      expect(tv.commands).toContain('echo which-tv')
      expect(slow.commands).not.toContain('echo which-tv')
    } finally {
      other.server.close()
    }
  })

  it('stops waiting for Allow at once when told to (D11)', async () => {
    const shy = newTv()
    shy.autoAccept = false
    const other = await startFakeAdbd(shy)
    try {
      const started = Date.now()
      const waiting = T.connect(`127.0.0.1:${other.port}`)
      for (let i = 0; i < 50 && T.getStatus().state !== 'waiting-auth'; i++) await new Promise((r) => setTimeout(r, 20))
      expect(T.getStatus().state).toBe('waiting-auth')
      T.disconnect()
      expect((await waiting).state).toBe('idle')
      expect(Date.now() - started).toBeLessThan(3000)
    } finally {
      other.server.close()
    }
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })

  it('uploads in chunks that fit a 4 KB TV and reads files back', async () => {
    const data = randomBytes(50_000)
    await T.pushB64('test', data, '/data/local/tmp/x.bin')
    expect(tv.files.get('/data/local/tmp/x.bin')?.equals(data)).toBe(true)
    const back = await T.pullB64('/data/local/tmp/x.bin')
    expect(back?.equals(data)).toBe(true)
    expect(await T.pullB64('/data/local/tmp/missing')).toBeNull()
  })

  it('stops an upload between chunks and leaves no part file (D11)', async () => {
    let chunks = 0
    await expect(T.pushB64('test', randomBytes(50_000), '/data/local/tmp/stop.bin', () => { chunks++ }, () => chunks >= 2)).rejects.toThrow(/Stopped/)
    expect(chunks).toBe(2)
    expect(tv.files.has('/data/local/tmp/stop.bin.b64')).toBe(false)
    expect(tv.files.has('/data/local/tmp/stop.bin')).toBe(false)
  })

  it('refuses shell syntax in names', () => {
    expect(() => T.q('/sdcard/a;reboot')).toThrow()
  })

  it('debloats with the home and setupwraith guards, then restores the recorded state', async () => {
    for (const p of ['com.google.android.tvlauncher', 'com.sony.dtv.promos', 'com.sony.dtv.analytics', D.SETUPWRAITH, 'com.android.tv.settings']) tv.packages.set(p, 'enabled')
    tv.packages.set('com.sony.dtv.alreadyoff', 'disabled')
    tv.homeClaims = ['com.google.android.tvlauncher/.MainActivity', `${D.SETUPWRAITH}/.RecoveryActivity`, 'com.android.tv.settings/.Home']
    tv.wifiOwners = `cname=${D.SETUPWRAITH}`
    tv.settings.set('window_animation_scale', '0.5')

    const r = await D.apply({ listId: 'custom', disable: ['com.google.android.tvlauncher', 'com.sony.dtv.promos', 'com.sony.dtv.analytics', D.SETUPWRAITH, 'com.sony.dtv.alreadyoff'], enable: [] })
    expect(r.warnings.join('\n')).toMatch(/Kept on for now: com.google.android.tvlauncher\. It is the TV's fallback Home/)
    expect(r.warnings.join('\n')).toMatch(/Skipped com.google.android.tungsten.setupwraith: the saved Wi-Fi network belongs to it/)
    expect(tv.packages.get('com.google.android.tvlauncher')).toBe('enabled')
    expect(tv.packages.get(D.SETUPWRAITH)).toBe('enabled')
    expect(tv.packages.get('com.sony.dtv.promos')).toBe('disabled')

    const list = D.savedListPath('custom', T.getStatus().probe!)
    const record = D.loadRecord(D.recordPath(list, '127.0.0.1'))
    expect(record.packages['com.sony.dtv.promos']).toBe('enabled')
    expect(record.packages['com.sony.dtv.alreadyoff']).toBe('disabled')
    expect(record.home).toBe('com.google.android.tvlauncher/.MainActivity')
    expect(record.settings.window_animation_scale).toBe('0.5')
    // Clean up opens on the list applied last on this TV, until it's restored (#199).
    const applied = (): string[] => D.lists(T.getStatus().probe).filter((l) => l.applied).map((l) => l.id)
    expect(applied()).toEqual(['custom'])

    const res = await D.restore('custom')
    expect(res.ok).toBe(true)
    expect(applied()).toEqual([])
    expect(tv.packages.get('com.sony.dtv.promos')).toBe('enabled')
    expect(tv.packages.get('com.sony.dtv.alreadyoff')).toBe('disabled')   // it was off before cleanup
    expect(tv.commands).toContain('settings put global window_animation_scale 0.5')
  })

  it("says when Restore couldn't switch a package back on", async () => {
    tv.packages.set('com.sony.dtv.promos', 'disabled')
    tv.stuckOff = ['com.sony.dtv.promos']
    const res = await D.restore('custom')
    tv.stuckOff = undefined
    expect(res.ok).toBe(false)
    expect(res.summary).toMatch(/Still off: com\.sony\.dtv\.promos/)
  })

  it('keeps the record when the TV drops in the middle of Clean up, so Restore puts things back (D25)', async () => {
    for (const p of ['com.sony.dtv.promos', 'com.sony.dtv.analytics', 'com.sony.dtv.ads']) tv.packages.set(p, 'enabled')
    tv.dropOn = /^pm disable-user --user 0 com\.sony\.dtv\.analytics$/
    const r = await D.apply({ listId: 'custom', disable: ['com.sony.dtv.promos', 'com.sony.dtv.analytics', 'com.sony.dtv.ads'], enable: [] }).catch((e: Error) => ({ ok: false, summary: e.message, warnings: [] }))
    expect(r.ok).toBe(false)
    expect(tv.packages.get('com.sony.dtv.promos')).toBe('disabled')
    expect(tv.packages.get('com.sony.dtv.ads')).toBe('enabled')
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
    const list = D.savedListPath('custom', T.getStatus().probe!)
    expect(D.loadRecord(D.recordPath(list, '127.0.0.1')).packages['com.sony.dtv.promos']).toBe('enabled')
    expect((await D.restore('custom')).ok).toBe(true)
    expect(tv.packages.get('com.sony.dtv.promos')).toBe('enabled')
    expect(tv.packages.get('com.sony.dtv.analytics')).toBe('enabled')
  })

  it('gives up on a command the TV never answers, and says so (D25)', async () => {
    tv.gone = true
    const started = Date.now()
    await expect(T.sh('test', 'echo never', { timeoutMs: 1500 })).rejects.toThrow()
    expect(Date.now() - started).toBeLessThan(10_000)
    tv.gone = false
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })

  it("quotes a Home that is an inner class, so the TV's shell keeps its name whole (D18)", () => {
    const cmds = D.restoreCommands([], { packages: {}, home: 'com.acme.tv/.Launcher$Home', settings: {} } as unknown as Parameters<typeof D.restoreCommands>[1], 'com.acme.tv', [])
    expect(cmds).toContain("cmd package set-home-activity --user 0 'com.acme.tv/.Launcher$Home'")
    const plain = D.restoreCommands([], { packages: {}, home: 'com.acme.tv/.Home', settings: {} } as unknown as Parameters<typeof D.restoreCommands>[1], 'com.acme.tv', [])
    expect(plain).toContain('cmd package set-home-activity --user 0 com.acme.tv/.Home')
  })

  it('refuses an error from the TV as the list of disabled packages (D14)', async () => {
    const shell = T.tv().shell.bind(T.tv())
    const spy = vi.spyOn(T.tv(), 'shell').mockImplementation(async (c: string, ms?: number) =>
      c === 'pm list packages -d' ? 'cmd: Failure calling service package: Broken pipe (32)\n' : shell(c, ms))
    await expect(T.packageSets()).rejects.toThrow('The TV returned no packages')
    spy.mockRestore()
    expect((await T.packageSets()).installed.size).toBeGreaterThan(0)
  })

  it('reads the package lists once for a few seconds, and again after a package changes (D24)', async () => {
    T.keepPackagesFor(4000)
    try {
      const reads = (): number => tv.commands.filter((c) => c === 'pm list packages').length
      const before = reads()
      await T.packageSets()
      await T.packageSets()
      expect(reads() - before).toBe(1)
      tv.packages.set('com.sony.dtv.promos', 'enabled')
      await T.sh('test', 'pm disable-user --user 0 com.sony.dtv.promos')
      expect((await T.packageSets()).disabled.has('com.sony.dtv.promos')).toBe(true)
      expect(reads() - before).toBe(2)
    } finally {
      T.keepPackagesFor(0)
    }
  })

  it('finds what pm list packages -d still lists', () => {
    expect(D.stillDisabled(['pm enable a.b', 'pm enable c.d', 'settings put global x 1', 'pm list packages -d'], 'package:c.d\npackage:e.f\n')).toEqual(['c.d'])
  })

  it('writes the record upstream recovery.py reads, and builds the same restore batch', async () => {
    if (!UPSTREAM) return
    const list = D.savedListPath('custom', T.getStatus().probe!)
    const notes: string[] = []
    const ours = D.restoreCommands(D.parseList(readFileSync(list, 'utf8')).entries.filter((e) => e.suggested).map((e) => e.pkg),
      D.loadRecord(D.recordPath(list, '127.0.0.1')), 'com.google.android.tvlauncher', notes)
    const theirs = execFileSync('python3', ['-I', join(UPSTREAM, 'tools', 'recovery.py'), '--commands', list, 'com.google.android.tvlauncher'],
      { env: { ...process.env, HOME: home, TV_HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n')
    expect(ours).toEqual(theirs)
  })
})

describe('upstream lists', () => {
  it('parses every bundled list', () => {
    const all = D.lists(undefined)
    expect(all.length).toBeGreaterThan(100)
  })

  it('finds the right list for a TV', () => {
    const all = D.lists({ host: '', model: 'BRAVIA 4K VH2', device: 'BRAVIA_VH2', product: 'BRAVIA_VH2_EU', manufacturer: 'Sony', release: '12', sdk: 31, build: '', adbSecure: '1' })
    expect(all[1].id).toMatch(/sony-bravia-4k-vh2|sony/)
    expect(all[1].score).toBeGreaterThan(0)
  })

  it('offers a family-inferred list for unlisted models of a known brand', () => {
    const all = D.lists({ host: '', model: 'MiTV-MSSP9', device: 'huangshan_mssp9', product: 'mssp9', manufacturer: 'Xiaomi', release: '9', sdk: 28, build: '', adbSecure: '1' })
    const inferred = all.find((l) => l.title.startsWith('Inferred for your Xiaomi'))
    expect(inferred).toBeDefined()
    expect(inferred!.id).toBe('xiaomi-mitv-mssp3')
  })

  it('offers the 4K Pro list to the first onn 4K Pro, and the 4K Plus list to other onn boxes (#159)', () => {
    const pro = { host: '', model: 'onn. Streaming Device 4K pro', device: 'SNA', product: 'jarvis', manufacturer: 'onn', release: '12', sdk: 31, build: '', adbSecure: '1' }
    const inferred = (probe: typeof pro): string | undefined => D.lists(probe).find((l) => l.title.startsWith('Inferred for your'))?.id
    expect(inferred(pro)).toBe('onn-4k-pro-gen2')
    expect(inferred({ ...pro, model: 'onn. 4K Streaming Stick', device: 'nowhere', product: 'nowhere' })).toBe('onn-4k-plus-2025')
  })

  it("finds this app's own Formuler list for both Formuler boxes, and infers it for other Z models (#187, #189)", () => {
    const z11 = { host: '', model: 'Formuler Z11 Pro MAX', device: 'Z11ProMAXBT1', product: 'Z11ProMAXBT1', manufacturer: 'FORMULER', release: '11', sdk: 30, build: '', adbSecure: '1' }
    expect(D.lists(z11)[1].id).toBe('formuler-z-series')
    expect(D.lists(z11)[1].score).toBeGreaterThanOrEqual(5)
    const z12 = { ...z11, model: 'Formuler Z12 Ultra', device: 'Z12Ultra', product: 'Z12Ultra', release: '12', sdk: 31 }
    expect(D.lists(z12)[1].id).toBe('formuler-z-series')
    expect(D.lists(z12)[1].score).toBeGreaterThanOrEqual(5)
    const z10 = { ...z11, model: 'Formuler Z10 Pro', device: 'Z10Pro', product: 'Z10Pro' }
    const all = D.lists(z10)
    expect(all.find((l) => l.id === 'formuler-z-series')).toBeDefined()
    expect(all.filter((l) => l.id === 'formuler-z-series')).toHaveLength(1)
    const list = D.parseList(readFileSync(resolve('resources/lists/formuler-z-series/debloat.txt'), 'utf8'))
    expect(list.entries.filter((e) => e.suggested)).toHaveLength(13)
    expect(D.stockLaunchers()).toContain('tv.formuler.siptv.leanbacklauncher.real')
  })

  it('lets the guided run apply a list only on a close match, never on a generic model name (D5)', () => {
    const box = { host: '', model: 'Android TV', device: 'nobox1', product: 'nobox1', manufacturer: 'Nobrand', release: '11', sdk: 30, build: '', adbSecure: '1' }
    const all = D.lists(box)
    expect(Math.max(...all.map((l) => l.score))).toBe(4)
    expect(guidedList(all)).toBeNull()
    const z11 = { host: '', model: 'Formuler Z11 Pro MAX', device: 'Z11ProMAXBT1', product: 'Z11ProMAXBT1', manufacturer: 'FORMULER', release: '11', sdk: 30, build: '', adbSecure: '1' }
    expect(guidedList(D.lists(z11))?.id).toBe('formuler-z-series')
  })

  it("finds the lists made from owners' shared lists for their own TVs (#163, #166, #169, #173, #193)", () => {
    const tv = (manufacturer: string, model: string, device: string, product = device) => ({ host: '', model, device, product, manufacturer, release: '14', sdk: 34, build: '', adbSecure: '1' })
    const cases: Array<[ReturnType<typeof tv>, string, number]> = [
      [tv('Sony', 'BRAVIA CT1', 'BRAVIA_CT1', 'BRAVIA_CT1_BR23_M_A'), 'sony-bravia-ct1', 18],
      [tv('VS', 'KT1', 'KT1'), 'mecool-kt1', 31],
      [tv('Xiaomi', 'MiTV-MZTU1', 'stepup'), 'xiaomi-mitv-mztu1', 21],
      [tv('askey', 'LP-502', 'adt3'), 'askey-lp-502', 37],
      [tv('SHARP', 'AQUOS-TVW24C', 'egaleo', 'tcegauw_b'), 'sharp-aquos-tvw24c', 8]
    ]
    for (const [probe, id, suggested] of cases) {
      expect(D.lists(probe)[1].id).toBe(id)
      const list = D.parseList(readFileSync(resolve(`resources/lists/${id}/debloat.txt`), 'utf8'))
      expect(list.entries.filter((e) => e.suggested)).toHaveLength(suggested)
    }
    // The LP-502 reports device adt3 like the HY320 Mini, so its list matches on the model only and leaves the HY320 Mini its own.
    expect(D.lists(tv('askey', 'HY320Mini', 'adt3'))[1].id).toBe('alwtniet-hy320-mini')
    expect(D.lists(tv('askey', 'ADT-3', 'adt3'))[1].id).toBe('alwtniet-hy320-mini')
    // MHEG stays out of the Sharp list until #194 says whether it took Live TV down.
    expect(D.parseList(readFileSync(resolve('resources/lists/sharp-aquos-tvw24c/debloat.txt'), 'utf8')).entries.find((e) => e.pkg === 'org.obs.mhegservice')?.suggested).toBe(false)
    expect(D.stockLaunchers()).toContain('com.chiptrip.tv.launcher')
  })

  it("matches a model that only the list's tv.json names", () => {
    const all = D.lists({ host: '', model: '55PUS7906/12', device: '55PUS7906', product: 'PH_55PUS7906', manufacturer: 'Philips', release: '11', sdk: 30, build: '', adbSecure: '1' })
    expect(all[1].id).toBe('philips-50pud7406')
    expect(all[1].score).toBeGreaterThan(0)
  })

  it("puts the TV's own brand first when nothing matches, without calling it a match", () => {
    const all = D.lists({ host: '', model: 'Unknown 99', device: 'nowhere', product: 'nowhere', manufacturer: 'Sharp', release: '11', sdk: 30, build: '', adbSecure: '1' })
    expect(all[1].id).toMatch(/^sharp/)
    expect(all.every((l) => l.score === 0)).toBe(true)
  })

  it('lists each list once, the inferred one right after the matches', () => {
    const xiaomi = { host: '', model: 'MiTV-MSSP9', device: 'huangshan_mssp9', product: 'mssp9', manufacturer: 'Xiaomi', release: '9', sdk: 28, build: '', adbSecure: '1' }
    const sharp = { ...xiaomi, model: 'Unknown 99', device: 'nowhere', product: 'nowhere', manufacturer: 'Sharp' }
    for (const probe of [undefined, xiaomi, sharp]) {
      const ids = D.lists(probe).map((l) => l.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
    const all = D.lists(xiaomi)
    expect(all[0].id).toBe('custom')
    const at = all.findIndex((l) => l.title.startsWith('Inferred for your Xiaomi'))
    expect(all.slice(1, at).every((l) => l.score > 0)).toBe(true)
    expect(all[at + 1].score).toBe(0)
  })

  it('keeps a family list that matches a little as a match', () => {
    // Redmi is in the Xiaomi family; the model alone matches the MSSP3 list, for a score under 5.
    const all = D.lists({ host: '', model: 'MiTV-MSSP3', device: 'elsewhere', product: 'elsewhere', manufacturer: 'Redmi', release: '9', sdk: 28, build: '', adbSecure: '1' })
    const own = all.filter((l) => l.id === 'xiaomi-mitv-mssp3')
    expect(own).toHaveLength(1)
    expect(own[0].score).toBeGreaterThan(0)
    expect(own[0].score).toBeLessThan(5)
  })

  it('does not infer a family when a list already matches exactly', () => {
    const all = D.lists({ host: '', model: 'MiTV-MSSP3', device: 'mssp3', product: 'mssp3', manufacturer: 'Xiaomi', release: '9', sdk: 28, build: '', adbSecure: '1' })
    expect(all.find((l) => l.title.startsWith('Inferred for your'))).toBeUndefined()
    expect(all.find((l) => l.id === 'xiaomi-mitv-mssp3')!.score).toBeGreaterThanOrEqual(5)
  })

  it('reads notes and commented-out packages', () => {
    const p = D.parseList('﻿# Header line\r\n# second\r\ncom.a.b   # ads\r\n# com.c.d   # keep this\r\n# Stock launcher: com.e.f\r\n')
    expect(p.header).toEqual(['Header line', 'second'])
    expect(p.entries).toEqual([{ pkg: 'com.a.b', note: 'ads', suggested: true, section: 'second' }, { pkg: 'com.c.d', note: 'keep this', suggested: false, section: 'second' }])
    expect(() => D.parseList('com.a.b; reboot\n')).toThrow(/not a package name/)
  })

  it("leaves the owner's choices unticked: personal-choice sections and the phone remote, casting and voice", () => {
    const text = readFileSync(resolve('resources/upstream/examples/xiaomi-mi-box-s/debloat.txt'), 'utf8')
    const entries = D.parseList(text).entries
    const by = (pkg: string) => entries.find((e) => e.pkg === pkg)!
    // Plain bloat stays a default.
    expect(D.choiceFor(by('com.mitv.tvhome.atv'))).toBeUndefined()
    // The section the Mi Box user lost the phone remote to.
    for (const pkg of ['com.google.android.tv.remote.service', 'com.google.android.apps.mediashell', 'com.mitv.milinkservice', 'com.google.android.katniss']) {
      expect(D.choiceFor(by(pkg)), pkg).toBeTruthy()
    }
    expect(D.choiceFor(by('com.mitv.milinkservice'))).toMatch(/^Personal choice: casting/)
    expect(D.choiceFor({ pkg: 'com.xiaomi.mitv.mediaexplorer', note: '', suggested: true })).toMatch(/USB drives/)
    expect(D.choiceFor({ pkg: 'com.tcl.android.webview', note: '', suggested: true })).toMatch(/YouTube ads/)
    // Streaming apps the Sony list switched off, so they had to be turned back on (Discord).
    expect(D.choiceFor({ pkg: 'com.netflix.ninja', note: '', suggested: true })).toBe('Turns off Netflix.')
    expect(D.choiceFor({ pkg: 'com.google.android.youtube.tvmusic', note: '', suggested: true })).toBe('Turns off YouTube Music.')
    expect(D.choiceFor(by('com.google.android.tv.remote.service'))).toMatch(/phone remote/)
    // Known features are protected even where a list does not label them.
    expect(D.choiceFor({ pkg: 'com.google.android.tv.remote.service', note: '', suggested: true })).toMatch(/phone remote/)
    for (const pkg of ['com.google.android.apps.tv.dreamx', 'com.google.android.backdrop']) {
      expect(D.choiceFor({ pkg, note: '', suggested: true }), pkg).toMatch(/Google Photos/)
    }
    expect(D.choiceFor({ pkg: 'com.vendor.ads', note: '', suggested: true, section: 'Optional: uncomment what you do not use' })).toMatch(/^Optional/)
  })

  it('names records the way recovery.py does', () => {
    if (!UPSTREAM) return
    const f = join(home, 'list.txt')
    writeFileSync(f, 'com.a.b\n')
    const py = execFileSync('python3', ['-I', '-c', `import sys; sys.path.insert(0, ${JSON.stringify(join(UPSTREAM, 'tools'))}); import recovery; print(recovery.record_path(${JSON.stringify(f)}, '192.168.1.50'))`],
      { env: { ...process.env, HOME: home } }).toString().trim()
    expect(D.recordPath(f, '192.168.1.50')).toBe(py)
  })
})

it('creates the app key once and derives its public half', () => {
  const keys = loadKeys(join(home, 'data', 'adbkey'))
  expect(keys).toHaveLength(1)
  expect(existsSync(join(home, 'data', 'adbkey.pub'))).toBe(true)
  expect(readFileSync(join(home, 'data', 'adbkey.pub'), 'utf8').trim()).toBe(keys[0].pub)
  expect(createHash('md5').update('x').digest('hex')).toHaveLength(32)
})

describe('who owns the Wi-Fi (discussion #13, #55)', () => {
  const W = `cname=${D.SETUPWRAITH}`
  const SYS = 'cname=android.uid.system:1000'
  const net = (head: string, id: number, ssid: string, cname: string): string =>
    `${head}ID: ${id} SSID: "${ssid}" PROVIDER-NAME: null BSSID: null FQDN: null PRIO: 0 HIDDEN: false\n NetworkSelectionStatus NETWORK_SELECTION_ENABLED\n hasEverConnected: true\n cuid=1000 ${cname} luid=1000 lname=x\n`
  const dump = (nets: string, extra = ''): string =>
    `${extra}Dump of WifiConfigManager\nWifiConfigManager - Log Begin ----\n2026 addOrUpdateNetwork ${W}\nWifiConfigManager - Log End ----\n` +
    `WifiConfigManager - Configured networks Begin ----\n${nets}WifiConfigManager - Configured networks End ----\n` +
    `WifiConfigManager - ConfigurationMap Begin ----\nmPerID={0=ID: 0 SSID: "Old" ${W}}\nWifiConfigManager - ConfigurationMap End ----\nWifiConfigManager - Last selected network ID 1\n`

  it('judges the network in use, not old ones or the rest of the dump (Android 9)', () => {
    // Joined again after setup: the network in use is the system's; an old one from setup is still saved.
    expect(D.parseWifi(dump(net('- DSBLE ', 0, 'Old', W) + net('* ', 1, 'Home', SYS)))).toEqual({ owner: 'system', lost: 1 })
    expect(D.parseWifi(dump(net('* ', 0, 'Home', W)))).toEqual({ owner: 'setupwraith', lost: 0 })
  })

  it('finds the network in use from mWifiInfo on newer Android', () => {
    const connected = 'mWifiInfo SSID: "Home", BSSID: aa:bb, MAC: 02:00, IP: /10.0.0.5, Security type: 2, Supplicant state: COMPLETED, RSSI: -50\n'
    expect(D.parseWifi(dump(net('', 0, 'Old', W) + net('', 1, 'Home', SYS), connected))).toEqual({ owner: 'system', lost: 1 })
    expect(D.parseWifi(dump(net('', 1, 'Home', W), connected))).toEqual({ owner: 'setupwraith', lost: 0 })
  })

  it('stays careful with nothing in use (Ethernet) or an unusual dump', () => {
    const idle = 'mWifiInfo SSID: <unknown ssid>, BSSID: <none>, Supplicant state: DISCONNECTED\n'
    expect(D.parseWifi(dump(net('', 0, 'Old', W) + net('', 1, 'Home', SYS), idle))).toEqual({ owner: 'setupwraith', lost: 0 })
    expect(D.parseWifi(dump(net('', 1, 'Home', SYS), idle))).toEqual({ owner: 'system', lost: 0 })
    expect(D.parseWifi(dump(''))).toEqual({ owner: 'unknown', lost: 0 })
    expect(D.parseWifi('')).toEqual({ owner: 'unknown', lost: 0 })
    expect(D.parseWifi(`something ${W} else`)).toEqual({ owner: 'setupwraith', lost: 0 })
  })

  it('knows a box on Ethernet, where no Wi-Fi can be forgotten and joined again', () => {
    const ip = '1: lo    inet 127.0.0.1/8 scope host lo\n2: eth0    inet 192.168.0.8/24 brd 192.168.0.255 scope global eth0\n3: wlan0    inet 192.168.0.9/24 scope global wlan0\n'
    expect(D.onEthernet(ip, '192.168.0.8')).toBe(true)
    expect(D.onEthernet(ip, '192.168.0.9')).toBe(false)
    expect(D.onEthernet(ip, '192.168.0.80')).toBe(false)
    expect(D.onEthernet('', '192.168.0.8')).toBe(false)
    expect(D.wraithNetworks(dump(net('', 0, 'Old', W) + net('', 1, 'Cafe', W) + net('', 2, 'Home', SYS)))).toBe(2)
    expect(D.wraithNetworks('')).toBe(0)
  })
})

describe('packages that came back on', () => {
  it('lists what the app switched off and is on again, leaving fallback Homes alone until Home is ours', async () => {
    const { cameBack, SETUPWRAITH } = await import('../src/main/debloat')
    const installed = new Set(['com.a.bloat', 'com.b.bloat', 'com.google.android.tvlauncher', SETUPWRAITH])
    const disabled = new Set(['com.b.bloat'])
    const active = ['com.a.bloat', 'com.b.bloat', 'com.gone.app', 'com.google.android.tvlauncher', SETUPWRAITH]
    expect(cameBack(active, installed, disabled, 'com.google.android.tvlauncher')).toEqual(['com.a.bloat'])
    expect(cameBack(active, installed, disabled, 'io.github.wingedpanther.cleanmytv.home')).toEqual(['com.a.bloat', 'com.google.android.tvlauncher', SETUPWRAITH])
  })
})
