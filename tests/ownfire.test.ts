// Your own fireplace video (#131), and launchers people install never switched off by default (#221).
import { mkdtempSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Server } from 'node:net'
import { configurePaths } from '../src/main/paths'
import * as T from '../src/main/tv'
import * as D from '../src/main/debloat'
import * as H from '../src/main/home'
import { englishOf } from '../src/main/i18n'
import { defaultTick } from '../src/renderer/src/lib/ticks'
import { FakeTv, newTv, startFakeAdbd } from './fake-adbd'

const home = mkdtempSync(join(tmpdir(), 'cytv-test-'))
process.env.HOME = home
process.env.USERPROFILE = home
configurePaths(resolve('resources'), join(home, 'data'))

describe('a video for the fireplace', () => {
  it('knows a video by its first bytes', () => {
    const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom'), Buffer.alloc(8)])
    const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0])
    expect(H.isVideo(mp4)).toBe(true)
    expect(H.isVideo(webm)).toBe(true)
    expect(H.isVideo(Buffer.from('\x89PNG\r\n\x1a\n....'))).toBe(false)
    expect(H.isVideo(Buffer.from('ftyp'))).toBe(false)
  })

  it('turns down a file over 64 MB before sending anything', async () => {
    const f = join(home, 'big.mp4')
    writeFileSync(f, '')
    truncateSync(f, H.FIRE_OWN_MAX + 1)
    expect(englishOf(await H.fireplaceOwn(f).catch((e: unknown) => e))).toMatch(/is 65 MB\. The TV takes a fireplace video of up to 64 MB/)
  })

  it('turns down a file that is not a video', async () => {
    const f = join(home, 'photo.mp4')
    writeFileSync(f, Buffer.from('\x89PNG\r\n\x1a\nnot a video at all'))
    expect(englishOf(await H.fireplaceOwn(f).catch((e: unknown) => e))).toMatch(/photo\.mp4 isn't a video the TV can play/)
  })

  it('has no own video for a TV it never sent one to', () => {
    expect(H.fireplaceVideo()).toBeNull()
  })
})

describe('launchers people install', () => {
  let tv: FakeTv
  let server: Server
  const PROJECTIVY = 'com.spocky.projengmenu'

  beforeAll(async () => {
    tv = newTv()
    for (const p of [PROJECTIVY, 'com.sony.dtv.promos', 'com.google.android.tvlauncher']) tv.packages.set(p, 'enabled')
    let port: number
    ;({ server, port } = await startFakeAdbd(tv))
    T.init(join(home, 'data', 'adbkey'), () => {})
    expect((await T.connect(`127.0.0.1:${port}`)).state).toBe('connected')
  })
  afterAll(() => { T.disconnect(); server.close() })

  it('shows Projectivy under its own name, unticked', async () => {
    const e = (await D.plan('custom')).entries.find((x) => x.pkg === PROJECTIVY)
    expect(e?.note).toBe('Projectivy Launcher')
    expect(e?.choice).toMatch(/Projectivy Launcher, a launcher you can use as Home/)
    expect(e && defaultTick(e)).toBe(false)
  })

  it("never ticks the app that is Home when it isn't the TV's own launcher", async () => {
    let e = (await D.plan('sony-bravia-4k-gb')).entries.find((x) => x.pkg === 'com.sony.dtv.promos')
    expect(e && defaultTick(e)).toBe(true)
    tv.home = 'com.sony.dtv.promos/.Home'
    e = (await D.plan('sony-bravia-4k-gb')).entries.find((x) => x.pkg === 'com.sony.dtv.promos')
    expect(e?.choice).toMatch(/the launcher that is Home right now/)
    expect(e && defaultTick(e)).toBe(false)
  })

  it("still ticks the TV's own launcher", async () => {
    tv.home = 'com.google.android.tvlauncher/.MainActivity'
    const plan = await D.plan('custom')
    const e = plan.entries.find((x) => x.pkg === 'com.google.android.tvlauncher')
    if (e) expect(e.choice).toBeUndefined()
  })
})
