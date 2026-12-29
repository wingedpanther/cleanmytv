// A fake TV for viewing the UI in a plain browser (npm run dev without Electron, or vite preview).
// Installed only when the preload script did not provide window.cytv.
import { GRID_DEFAULT } from '@shared/grid'
import type {
  OpenShelfInfo,
  AppSize,
  ApplyResult,
  CheckItem,
  ConnStatus,
  CytvApi,
  HomeConfig,
  KnownTv,
  DebloatEntry,
  DebloatPlan,
  DownloadProgress,
  LogLine,
  Probe,
  SystemState,
  ToolId,
  TvApp
} from '@shared/api'
import { stepsFor, symptom, warningFor, type SymptomId } from '@shared/symptoms'
import { addDays } from '@shared/screentime'
import type { ScreenDay, ScreenTimeData } from '@shared/api'

/** 40 days of made-up evenings: the same few apps, more at weekends. */
function mockScreenTime(): ScreenTimeData {
  const today = new Date().toISOString().slice(0, 10)
  const first = addDays(today, -39)
  const days: ScreenDay[] = []
  for (let i = 0; i < 40; i++) {
    const day = addDays(first, i)
    const weekend = [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay())
    const k = (weekend ? 1.6 : 1) * (0.7 + ((i * 37) % 10) / 20)
    const apps: Record<string, number> = {
      'com.google.android.youtube.tv': Math.round(4200 * k),
      'com.netflix.ninja': Math.round(3000 * k),
      'com.spotify.tv.android': i % 3 ? Math.round(1200 * k) : 0,
      'cmtv_input.hw1': weekend ? Math.round(2400 * k) : 0
    }
    const total = Object.values(apps).reduce((a, b) => a + b, 0)
    const hours = Array.from({ length: 24 }, (_, h) => (h >= 18 && h <= 23 ? Math.round(total / 6) : 0))
    const stats: ScreenDay['stats'] = {}
    for (const [p, sec] of Object.entries(apps)) if (sec) stats[p] = { sessions: 1 + (i % 4), longest: Math.round(sec * 0.6), last: Math.round(new Date(`${day}T22:40:00Z`).getTime() / 1000) }
    days.push({ day, apps, hours, stats })
  }
  return { allowed: true, today, first, days, names: { 'cmtv_input.hw1': 'PS5' } }
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

let mockDaily = false

export function installMock(): void {
  if (window.cytv) return

  const logs = new Set<(l: LogLine) => void>()
  const progress = new Set<(p: DownloadProgress) => void>()
  const statuses = new Set<(s: ConnStatus) => void>()
  const log = (task: string, level: LogLine['level'], text: string): void =>
    logs.forEach((cb) => cb({ task, level, text, time: Date.now() }))

  const probe: Probe = {
    host: '192.168.1.50',
    model: 'K-65XR90M2',
    device: 'BRAVIA_AE3',
    product: 'BRAVIA_AE3_PA',
    manufacturer: 'Sony',
    release: '14',
    // ?sdk=26 for an Android 8 TV.
    sdk: Number(new URLSearchParams(location.search).get('sdk')) || 34,
    build: 'UKN4.250422.001',
    adbSecure: '1'
  }
  // ?nomatch: no bundled list fits the TV. ?applied: Clean up already ran.
  const noMatch = new URLSearchParams(location.search).has('nomatch')
  const back = new URLSearchParams(location.search).has('back')
  // A Snowa TV, whose Huma launcher switches USB debugging off when it starts (#137).
  const snowa = new URLSearchParams(location.search).has('snowa') ? 'ir.huma.android.launcher' : undefined
  // ?lostkeys: Guide and Input only reach Google TV's launcher, and TV only the switched-off Live Channels (#161).
  const lostKeys = new URLSearchParams(location.search).has('lostkeys')
  const applied = back || new URLSearchParams(location.search).has('applied')
  // ?connected opens the mock already connected, for looking at the later steps.
  let status: ConnStatus = new URLSearchParams(location.search).has('connected')
    ? { state: 'connected', host: probe.host, probe }
    : { state: 'idle' }
  const setStatus = (s: ConnStatus): void => {
    status = s
    statuses.forEach((cb) => cb(s))
  }

  const tools: Record<ToolId, boolean> = { jdk: false, sdk: false, 'platform-tools': false }
  let launcherInstalled = false
  let launcherHome = false
  let homeInstalled = false
  let shelf: OpenShelfInfo = new URLSearchParams(location.search).has('shelf') ? { installed: '0.9.0', latest: '0.10.0', update: true } : { installed: null, latest: '0.10.0', update: false }
  let homeIsHome = false
  let googleKept = false
  let keySeq = 0
  let themeSavedAt: number | null = null
  const homeConfig: HomeConfig = {
    layout: 'shelf', sections: ['nowplaying', 'dock', 'watchnext', 'rows', 'folders', 'grid'], top_space: 25, quick: ['inputs', 'wifi', 'settings'],
    rows: [{ name: 'Watch', apps: ['com.netflix.ninja', 'com.google.android.youtube.tv'] }], folders: [], new_apps_to: '', dock_scale: 100, tile_scale: 100, buttons_on: false, buttons: [], stock_redirect: '', power_on_input: false, power_on_target: '', power_on_wait: 0,
    accent: '#4CAF50', focus: 'lift', background: '#1C2A1F', wallpaper_dim: 35, snow: false,
    edit_on_tv: false, idle_style: 'corner', font: 'default', bing_daily: false, bing_caption: true, theme_memory: true, lock_editor: false, update_check: true, keyboard_guard: true, number_keys: true, home_twice: true, limits: {}, shade_top: 60, shade_top_reach: 40, shade_bottom: 80, shade_bottom_reach: 65, wash: 50, wash_reach: 100,
    order: [], hidden: [], watch_skip: [], dock_size: 5, columns: 6, show_names: true, name_focus: false, follow_colour: false, pin_focus: false, focus_usual: false, tilt: false, glass_banners: false, card_icons: true, grid_blocks: GRID_DEFAULT, glass_backdrop: 'slate', glass_headline: true,
    icon_style: 'banner', tile_shape: 'wide', tile_glass: 10, dock_glass: 0, clock_glass: 0, clock_font: 'mono', intro: true, wallpaper_from: '',
    wifi_name: '', wifi_password: '', wifi_security: 'WPA', guest_apps: [],
    lock_on: false, lock_apps: [], lock_system: false, lock_for: 'sleep', lock_show: 'badge', fire_wall: false, fire_sound: true, fire_wall_sound: false, fire_volume: 40, fire_timer: 0, slide_minutes: 0, slide_from: 'mine', other_apps: false, live_tv: true, slides_on_tv: 0, note_on_tv: '', fire_on_tv: false, lock_pin_set: false, themes_on_tv: 0, can_change_settings: true,
    clock: 'time_date', greeting: '', names: {}, idle_minutes: 0,
    weather_place: 'Dublin', weather_lat: 53.3331, weather_lon: -6.2489, weather_unit: 'c', weather_hours: false, weather_days: false, memory: false, day_night: false, day_at: 420, night_at: 1140, day_sun: false, bedtime_on: false, bedtime_at: 1410, bedtime_days: [1, 2, 3, 4, 5, 6, 7], input_tiles: false, screen_goal: 0, lock_screentime: false, st_bg: '', st_opacity: 55, st_text: '', st_bars: '', looks_saved: [],
    visualiser: true, viz_style: 'bars', viz_bars: 32, viz_height: 12, viz_opacity: 85, viz_colour: 'accent', viz_peaks: true, viz_sensitivity: 100,
    has_wallpaper: false,
    tv_inputs: [{ id: 'com.mediatek.tvinput/.hdmi.HDMIInputService/HW5', name: 'PlayStation 5' }, { id: 'com.mediatek.tvinput/.hdmi.HDMIInputService/HW6', name: 'HDMI 2' }]
  }
  let tvs: KnownTv[] = [
    { host: '192.168.1.50', device: 'BRAVIA_AE3', model: 'K-65XR90M2', manufacturer: 'Sony', lastUsed: Date.now() - 3600_000 },
    { host: '192.168.1.62', device: 'oneday', model: 'MIBOX4', manufacturer: 'Xiaomi', lastUsed: Date.now() - 86400_000 }
  ]

  const apps: TvApp[] = [
    ['com.netflix.ninja', 'Netflix'],
    ['com.google.android.youtube.tv', 'YouTube'],
    ['com.amazon.amazonvideo.livingroom', 'Prime Video'],
    ['com.disney.disneyplus', 'Disney+'],
    ['com.spotify.tv.android', 'Spotify'],
    ['com.plexapp.android', 'Plex'],
    ['com.apple.atve.androidtv.appletv', 'Apple TV'],
    ['tv.twitch.android.app', 'Twitch'],
    ['com.google.android.youtube.tvmusic', 'YouTube Music'],
    ['org.videolan.vlc', 'VLC'],
    ['com.hbo.hbonow', 'Max'],
    ['com.sony.dtv.tvlin', 'Live TV'],
    ['com.android.vending', 'Google Play Store'],
    ['com.google.android.apps.photos', 'Google Photos']
  ].map(([pkg, label], i) => ({ pkg, label, tv: i !== 13 }))

  const entries: DebloatEntry[] = [
    ['com.sony.dtv.promos', 'sponsored rows on Home', true, 'enabled', 41],
    ['com.google.android.apps.tv.launcherx', 'stock launcher; disable after the new one is Home', true, 'enabled', 38],
    ['com.google.android.tungsten.setupwraith', 'its RecoveryActivity otherwise takes over Home', true, 'enabled', 33],
    ['com.sony.dtv.discovery', 'Discover row', true, 'enabled', 12],
    ['com.google.android.apps.tv.dreamx', 'Google screensaver', true, 'enabled', 29],
    ['com.google.android.feedback', 'feedback reporter', true, 'disabled', 52],
    ['com.sony.dtv.smarthelp', 'Help app', true, 'enabled', 9],
    ['com.sony.dtv.analytics', 'usage analytics', true, 'enabled', 11],
    ['com.google.android.tts', 're-enable if you use accessibility speech', false, 'enabled', 18],
    ['com.sony.dtv.airplayapp', 'AirPlay; kept by owner', false, 'enabled', 3],
    ['com.sony.dtv.bravia.cam', 'BRAVIA CAM', false, 'absent', 2],
    ['com.sony.dtv.osat.album', 'Album app', true, 'enabled', 6],
    ['com.sony.dtv.seeds.iot.remotestart', 'remote start receiver for seeds IoT', true, 'enabled', 5],
    ['com.google.android.tv.remote.service', 'phone-as-remote (Google TV app)', true, 'enabled', 23]
  ].map(([pkg, note, suggested, state, common]) => ({
    pkg: pkg as string,
    note: note as string,
    suggested: suggested as boolean,
    state: state as DebloatEntry['state'],
    common: common as number
  }))
  let record: DebloatPlan['record']
  // ?applied opens Clean up as after a first run, for looking at Something broke.
  if (applied) {
    record = { path: '~/.cleanyourtv/recovery-192.168.1.50-3fa1b2c4.json', created: '2026-11-20T21:14:00+0000' }
    for (const e of entries) {
      if (e.state !== 'enabled' || !e.suggested || e.pkg.includes('tungsten') || e.pkg.includes('launcherx')) continue
      e.recorded = 'enabled'
      e.state = 'disabled'
    }
  }
  // ?back: after that first run, a system update turned two of them back on (#209), and Hoppr is in the list.
  if (back) {
    for (const e of entries) {
      if (e.pkg === 'com.sony.dtv.promos' || e.pkg === 'com.sony.dtv.smarthelp') {
        e.state = 'enabled'
        e.saved = true
      } else if (e.state === 'disabled' && e.recorded === 'enabled') e.saved = true
    }
    entries.push({
      pkg: 'com.hoppr.androidtv.thumper.prodtv', note: 'Hoppr ad and analytics engine', suggested: true, state: 'enabled', common: 1,
      choice: "Turns off Orange TV's live channels."
    })
  }
  const backList = 'sony-bravia-9-ii'
  let fireOwn: string | null = null
  const turned: Record<string, SymptomId> = {}

  const ok = (summary: string, warnings: string[] = []): ApplyResult => ({ ok: true, summary, warnings })

  const sys: SystemState = {
    sdk: 34,
    privateDnsMode: 'opportunistic',
    privateDnsHost: '',
    animationScale: '1.0',
    matchFrameRate: 'null',
    storage: { freeKb: 831000, totalKb: 5806884 }
  }

  async function fakeDownload(tool: keyof typeof tools): Promise<ApplyResult> {
    const total = tool === 'jdk' ? 190e6 : tool === 'sdk' ? 160e6 : 12e6
    for (let r = 0; r <= total; r += total / 20) {
      progress.forEach((cb) => cb({ tool, received: r, total, phase: 'download' }))
      await wait(80)
    }
    progress.forEach((cb) => cb({ tool, received: total, total, phase: 'extract' }))
    await wait(400)
    progress.forEach((cb) => cb({ tool, received: total, total, phase: 'done' }))
    tools[tool] = true
    log('download', 'ok', `${tool} ready`)
    return ok(`${tool} downloaded`)
  }

  const api: CytvApi = {
    platform: 'darwin',
    setLanguage: async () => {},
    async scan() {
      await wait(1200)
      return [{ host: '192.168.1.50' }, { host: '192.168.1.73' }]
    },
    async discover() {
      return [
        { host: '192.168.1.50', name: 'Living Room TV', ready: true },
        { host: '192.168.1.73', name: 'Bedroom Chromecast', ready: false, connectPort: 41827, pairPort: 37145 },
        { host: '192.168.1.81', name: 'Den TV', ready: false }
      ]
    },
    async stopDiscovery() {},
    async connect(host) {
      setStatus({ state: 'connecting', host })
      await wait(700)
      if (host === '192.168.1.73') {
        const s: ConnStatus = { state: 'error', host, needsPairing: true, error: 'The TV answered but wants Wireless debugging pairing first.' }
        setStatus(s)
        return s
      }
      setStatus({ state: 'waiting-auth', host })
      await wait(2500)
      const s: ConnStatus = { state: 'connected', host, probe: { ...probe, host } }
      setStatus(s)
      log('connect', 'ok', `Connected to ${probe.manufacturer} ${probe.model}`)
      return s
    },
    async disconnect() {
      setStatus({ state: 'idle' })
    },
    async status() {
      return status
    },
    async lastHost() {
      return '192.168.1.50'
    },
    async reconnect() {
      return null
    },
    async checkAdbClosed(host) {
      await wait(800)
      return { closed: true, message: `${host}:5555 is closed: the TV refused the connection.` }
    },
    async dailyCheck() { return mockDaily },
    async setDailyCheck(on: boolean) { mockDaily = on; return mockDaily },
    async checkUpdate() {
      return { current: '0.2.1', latest: '0.3.0', available: true, url: 'https://github.com/wingedpanther/cleanmytv/releases/tag/v0.3.0', canInstall: true }
    },
    async downloadUpdate() {
      for (let r = 0; r <= 100; r += 10) { progress.forEach((cb) => cb({ tool: 'update', received: r, total: 100, phase: 'download' })); await wait(150) }
      return ok('Version 0.3.0 is downloaded and checked.')
    },
    async installUpdate() {
      await wait(500)
      return ok('Installing the update. CleanMyTV closes and opens again in a moment.')
    },
    async stopJob() {},
    async bootCheck() {
      await wait(2500)
      return { ok: true, reconnected: true, summary: 'The TV restarted and its home screen came up (io.github.wingedpanther.cleanmytv.home).' }
    },
    async pair(host) {
      log('pair', 'cmd', `adb pair ${host}`)
      await wait(1500)
      return ok('Paired. Port 5555 is open until the next reboot.')
    },
    async checks() {
      await wait(300)
      const connected = status.state === 'connected'
      const items: CheckItem[] = [
        { id: 'network', label: 'This computer is on a network', status: 'ok', detail: 'Wi-Fi, 192.168.1.20' },
        { id: 'tv', label: 'TV answers on port 5555', status: connected ? 'ok' : 'missing', detail: connected ? `${status.host}` : 'Turn on USB debugging on the TV, then find it below.' },
        { id: 'auth', label: 'TV allows this computer', status: connected ? 'ok' : 'missing', detail: connected ? 'Allowed' : 'The TV asks once. Choose Allow.' },
        { id: 'platform-tools', label: "Google's adb (only for pairing)", status: tools['platform-tools'] ? 'ok' : 'optional', detail: 'Some Google TVs need a one-time pairing code.', download: tools['platform-tools'] ? undefined : 'platform-tools' }
      ]
      return items
    },
    async bugReport() {
      return 'CleanMyTV 0.0.0-dev, darwin 25.0.0 arm64\nTV: Sony BRAVIA 4K VH2 (device BRAVIA_VH2, product BRAVIA_VH2_EU), Android 12 (SDK 31), build mock'
    },
    async saveReport() {
      await wait(800)
      return '/Users/you/Downloads/cleanmytv-report-k-65xr90m2-2026-11-21.txt'
    },
    async recordStart() {},
    async recordStop() {
      await wait(500)
      return '/Users/you/Documents/cleanmytv-log-bravia-4k-vh2.txt'
    },
    async recordCancel() {},
    async shareInfo() {
      await wait(300)
      const off = entries.filter((e) => e.state === 'disabled').map((e) => ({ pkg: e.pkg, note: e.note }))
      const kept = entries.filter((e) => e.suggested && e.state === 'enabled').map((e) => ({ pkg: e.pkg, note: e.note }))
      return {
        app: '0.0.0-dev',
        tv: { manufacturer: probe.manufacturer, model: probe.model, device: probe.device, product: probe.product, android: probe.release, sdk: probe.sdk, build: probe.build, fingerprint: 'Sony/BRAVIA_AE3_PA/BRAVIA_AE3:14/UKN4.250422.001/1:user/release-keys' },
        matched: noMatch ? null : 'sony-bravia-9-ii',
        home: homeIsHome ? 'io.github.wingedpanther.cleanmytv.home/.MainActivity' : 'com.google.android.apps.tv.launcherx/.home.HomeActivity',
        stockLauncher: 'com.google.android.apps.tv.launcherx',
        lists: record ? [{ id: noMatch ? 'custom' : 'sony-bravia-9-ii', title: 'Custom list', off, kept }] : [],
        keptLauncher: googleKept ? { pkg: 'com.google.android.apps.tv.launcherx', why: 'owner' as const } : null
      }
    },
    async checkup() {
      await wait(400)
      return [
        { id: 'keyboard', label: 'Keyboard', ok: false, detail: 'The TV is on the phone keyboard ("Use the keyboard on your mobile device"). com.google.android.inputmethod.latin can type on the TV.', fix: 'Use it' },
        { id: 'home', label: 'Home screen', ok: true, detail: 'CleanMyTV Home opens on the Home button.' },
        { id: 'voice', label: "Remote's microphone", ok: true, detail: 'Voice search and its microphone service are both on.' },
        { id: 'screensaver', label: 'Screensaver', ok: true, detail: 'The screensaver app is on.' }
      ]
    },
    async checkupFix(id) {
      await wait(400)
      return (await this.checkup()).map((i) => (i.id === id ? { ...i, ok: true, detail: 'Fixed.' } : i))
    },
    download: (tool) => fakeDownload(tool),
    async lists() {
      await wait(200)
      return [
        { id: 'custom', title: 'My TV is not listed: pick from packages other TVs disable', score: 0 },
        { id: 'sony-bravia-9-ii', title: 'Sony BRAVIA 9 II, K-65XR90M2 (2026, device BRAVIA_AE3, MediaTek MT5838)', score: noMatch ? 0 : 9 },
        { id: 'sony-bravia-4k-ae2', title: 'Sony BRAVIA 4K AE2 (BRAVIA_AE2, MediaTek MT5897), North America', score: noMatch ? 0 : 3 },
        { id: 'tcl-g10-google-tv', title: 'TCL 55" 4K Google TV, 2023 (G10, Realtek RTD2875P)', score: 0 },
        { id: 'xiaomi-mi-box-s', title: 'Xiaomi Mi Box S (MIBOX4, oneday), streaming box', score: 0 },
        { id: 'philips-r8g-google-tv', title: 'Philips R8G Google TV (MOKA, Realtek RTD2851F), US', score: 0 }
      ]
    },
    async tvPackages() {
      await wait(300)
      return ['com.tcl.tguard', 'com.tcl.usercenter', 'com.android.vending', 'com.netflix.ninja'].map((pkg) => ({ pkg, note: '', suggested: true, state: 'enabled' as const, common: pkg === 'com.tcl.tguard' ? 12 : 0, added: true }))
    },
    async plan(listId) {
      await wait(500)
      return {
        listId,
        title: 'Sony BRAVIA 9 II, K-65XR90M2 (2026, device BRAVIA_AE3, MediaTek MT5838)',
        header: ['Google TV 14 (API 34), build UKN4.250422.001.', 'Everything is DISABLED, not uninstalled.'],
        entries: entries.map((e) => {
          const warning = warningFor(e.pkg, probe.manufacturer)
          return { ...e, ...(warning ? { warning } : {}), ...(turned[e.pkg] ? { turnedOn: turned[e.pkg] } : {}) }
        }),
        record,
        homePackage: launcherHome ? 'com.gathin.tvhome' : 'com.google.android.apps.tv.launcherx',
        adbOff: snowa
      }
    },
    async applyDebloat(req) {
      log('debloat', 'info', 'Recording the current state first')
      await wait(500)
      if (!record) record = { path: '~/.cleanyourtv/recovery-192.168.1.50-3fa1b2c4.json', created: new Date().toISOString() }
      const warnings: string[] = []
      for (const pkg of req.disable) {
        const e = entries.find((x) => x.pkg === pkg)
        if (pkg === 'com.google.android.apps.tv.launcherx' && !launcherHome && !req.forceHome) {
          warnings.push('Skipped com.google.android.apps.tv.launcherx: it owns Home. Install the new launcher first, then apply again.')
          continue
        }
        log('debloat', 'cmd', `pm disable-user --user 0 ${pkg}`)
        await wait(120)
        if (e) {
          e.recorded ??= e.state
          e.state = 'disabled'
          e.saved = true
        }
      }
      for (const pkg of req.enable) {
        log('debloat', 'cmd', `pm enable ${pkg}`)
        const e = entries.find((x) => x.pkg === pkg)
        if (e) {
          e.state = 'enabled'
          delete e.saved
        }
      }
      return ok(`Disabled ${req.disable.length - warnings.length} packages, switched ${req.enable.length} back on.`, warnings)
    },
    async restore() {
      await wait(900)
      entries.forEach((e) => {
        if (e.recorded) e.state = e.recorded
      })
      log('restore', 'ok', 'Restored the recorded state')
      return ok('Put back the state recorded before the first change.')
    },
    async cameBack() {
      const on = entries.filter((e) => e.saved && e.state === 'enabled').map((e) => e.pkg)
      return on.length ? [{ listId: backList, packages: on }] : []
    },
    async keepOn(_listId, pkgs) {
      await wait(200)
      for (const e of entries) if (pkgs.includes(e.pkg)) delete e.saved
      return ok(`CleanMyTV no longer keeps ${pkgs.length} apps off: ${pkgs.join(', ')}. Nothing on the TV changed.`)
    },
    async brokeSteps(id) {
      await wait(300)
      const off = entries.filter((e) => e.state === 'disabled' && e.recorded === 'enabled').map((e) => e.pkg)
      return { symptom: id, steps: stepsFor(id, off).map((s) => s.map(({ pkg, link }) => ({ pkg, why: link.why(), ...(link.issue ? { issue: link.issue } : {}) }))), hint: symptom(id).hint?.() }
    },
    async brokeFix(id, pkgs) {
      for (const pkg of pkgs) {
        log('debloat', 'cmd', `pm enable ${pkg}`)
        await wait(150)
        const e = entries.find((x) => x.pkg === pkg)
        if (e) e.state = 'enabled'
        turned[pkg] = id
      }
      log('something broke', 'ok', `Turned back on: ${pkgs.join(', ')}.`)
      return ok(`Turned back on: ${pkgs.join(', ')}.`)
    },
    async saveBackup() {
      await wait(300)
      return '/Users/you/Documents/cleanmytv-backup-k-65xr90m2-2026-11-21.json'
    },
    async openBackup() {
      await wait(300)
      return { file: 'cleanmytv-backup-k-65xr90m2-2026-11-21.json', savedAt: new Date().toISOString(), tv: 'Sony K-65XR90M2', otherModel: false, switchOff: ['com.sony.dtv.promos', 'com.sony.dtv.discovery'], missing: [], home: homeInstalled ? 'apply' : 'not-installed' }
    },
    async restoreBackup() {
      await wait(900)
      return ok('Restored the backup. Disabled 2 of 2 packages.')
    },
    async useStockLauncher() {
      launcherHome = false
      homeIsHome = false
      return ok('Home belongs to com.google.android.apps.tv.launcherx again.')
    },
    async keepGoogleLauncher(on) {
      await wait(600)
      googleKept = on
      homeConfig.stock_redirect = on ? 'com.google.android.apps.tv.launcherx' : ''
      return ok(on ? 'com.google.android.apps.tv.launcherx is on again, and Clean up leaves it on.' : 'com.google.android.apps.tv.launcherx is off again, and CleanMyTV Home is Home.')
    },
    async otherLaunchers() {
      await wait(300)
      return ['com.spocky.projengmenu']
    },
    async useOtherLauncher(pkg) {
      homeIsHome = false
      return ok(`${pkg} is Home now. CleanMyTV Home stays installed; use it again from this tab.`)
    },
    async homeStatus() {
      await wait(200)
      return { oldLauncher: launcherInstalled, installed: homeInstalled, versionName: homeInstalled ? '0.2.0-preview' : undefined, isHome: homeIsHome, bundled: true, bundledVersion: '0.2.0-preview', googleLauncher: 'com.google.android.apps.tv.launcherx', googleKept, adbOff: snowa, lostButtons: lostKeys && !googleKept ? [{ pkg: 'com.google.android.apps.tv.launcherx', buttons: ['Guide', 'Input'], off: homeIsHome }, { pkg: 'com.google.android.tv', buttons: ['TV'], off: true }] : undefined }
    },
    async removeOldLauncher() {
      await wait(800)
      launcherInstalled = false
      return ok('The CleanYourTV launcher is removed from the TV.')
    },
    async installHome() {
      for (const text of ['pm install -r /data/local/tmp/cmtv-home.apk', 'am start -W -n io.github.wingedpanther.cleanmytv.home/.MainActivity']) {
        log('install', 'cmd', text)
        await wait(500)
      }
      homeInstalled = true
      homeIsHome = true
      launcherHome = false
      return ok('CleanMyTV Home is Home now. Press Home on the remote to see it.')
    },
    async useHome() {
      await wait(600)
      homeIsHome = true
      launcherHome = false
      return ok('Switched. Press Home on the remote to see it.')
    },
    async homeApps() {
      await wait(200)
      return apps
    },
    async setRemoteButtons(on) {
      await wait(400)
      homeConfig.buttons_on = on
      return { ...homeConfig }
    },
    async setLockPin(pin) {
      await wait(300)
      if (!/^\d{4,6}$/.test(pin)) throw new Error('The PIN must be 4 to 6 digits.')
      homeConfig.lock_pin_set = true
      return { ...homeConfig }
    },
    async setAppLock(on) {
      await wait(300)
      if (on && !homeConfig.lock_pin_set) throw new Error('Set a PIN first.')
      homeConfig.lock_on = on
      return { ...homeConfig }
    },
    async clearAppLock() {
      await wait(300)
      homeConfig.lock_on = false
      homeConfig.lock_pin_set = false
      return { ...homeConfig }
    },
    async themePackBegin() { await wait(200) },
    async themePackPut() { await wait(60) },
    async setSlides(jpegs) {
      await wait(300 * jpegs.length + 200)
      homeConfig.slides_on_tv = jpegs.length
      if (!jpegs.length) homeConfig.slide_minutes = 0
      return { ...homeConfig }
    },
    async setTvNote(text) {
      await wait(300)
      homeConfig.note_on_tv = text.trim().slice(0, 200)
      return { ...homeConfig }
    },
    async slidesSaver() {
      await wait(300)
      return { ok: true, summary: "The slideshow is the TV's screensaver now.", warnings: [] }
    },
    async fireplaceOwn() {
      await wait(2500)
      homeConfig.fire_on_tv = true
      fireOwn = 'Cosy fire 1080p.mp4'
      return ok(`${fireOwn} is the fireplace on the TV now, with the usual crackle. The video plays without its own sound.`)
    },
    async fireplaceVideo() {
      return fireOwn
    },
    async fireplace(action) {
      await wait(action === 'put' ? 2500 : 400)
      if (action === 'put') { homeConfig.fire_on_tv = true; fireOwn = null }
      if (action === 'remove') { homeConfig.fire_on_tv = false; homeConfig.fire_wall = false; fireOwn = null }
      return { ok: true, summary: action === 'saver' ? "The fireplace is the TV's screensaver now." : action === 'remove' ? 'The fireplace is off the TV.' : 'The fireplace is on the TV.', warnings: [] }
    },
    async themePackEnd(order) {
      await wait(300)
      homeConfig.themes_on_tv = order.length
      return { ...homeConfig }
    },
    async themePackRemove() {
      await wait(300)
      homeConfig.themes_on_tv = 0
      return { ...homeConfig }
    },
    async saveThemeOnTv(name) {
      await wait(300)
      homeConfig.themes_on_tv = (homeConfig.themes_on_tv ?? 0) + (name ? 1 : 0)
      return { ...homeConfig }
    },
    async saveHomeLook(slot) {
      await wait(300)
      homeConfig.looks_saved = [...new Set([...(homeConfig.looks_saved ?? []), slot])].sort()
      return { ...homeConfig }
    },
    async screenTime() {
      return mockScreenTime()
    },
    async screenTimeClear() {
      return mockScreenTime()
    },
    async saveScreenTimeCsv(from, to) {
      return `/Users/you/Documents/cleanmytv-screen-time-${from}-to-${to}.csv`
    },
    async homeKeys() {
      keySeq += 1
      return keySeq % 3 === 0 ? [{ seq: keySeq, code: 83, name: 'KEYCODE_NOTIFICATION' }] : []
    },
    async readHomeConfig() {
      await wait(200)
      return { ...homeConfig }
    },
    async setHomeConfig(change) {
      await wait(150)
      Object.assign(homeConfig, change)
      return { ...homeConfig }
    },
    async setHomeWallpaper(jpeg) {
      await wait(800)
      homeConfig.has_wallpaper = jpeg !== null
      return { ...homeConfig }
    },
    async pictureToJpeg() {
      throw new Error("This picture's format can't be opened here. Save it as a JPEG or PNG and choose that.")
    },
    async applyHomeTheme(theme) {
      await wait(900)
      themeSavedAt ??= Date.now()
      Object.assign(homeConfig, theme.look)
      if (theme.wallpaper !== undefined) homeConfig.has_wallpaper = theme.wallpaper !== null
      return { ...homeConfig }
    },
    async themeBackup() {
      return { savedAt: themeSavedAt, withWallpaper: true, wallpaperAtRisk: false }
    },
    async restoreThemeBackup() {
      await wait(600)
      themeSavedAt = null
      return { ...homeConfig }
    },
    async forgetThemeBackup() {
      themeSavedAt = null
    },
    async saveHomeTheme(name) {
      await wait(300)
      return { ok: true, summary: `Saved “${name}”.`, warnings: [] }
    },
    async knownTvs() {
      return tvs.map((t) => ({ ...t }))
    },
    async connectKnown(host) {
      return api.connect(host)
    },
    async forgetTv(host) {
      tvs = tvs.filter((t) => t.host !== host)
      return tvs.map((t) => ({ ...t }))
    },
    async saveTvThumb(host, dataUrl) {
      tvs = tvs.map((t) => (t.host === host ? { ...t, thumb: dataUrl, thumbAt: Date.now() } : t))
      return tvs.map((t) => ({ ...t }))
    },
    async screenshot() {
      await wait(900)
      return gradientUrl('#101820', '#0b2a3a', '#000000')
    },
    async saveScreenshot() {
      await wait(300)
      return '/Users/me/Pictures/TV 2026-11-11 10.42.png'
    },
    async thumbShot() {
      return gradientUrl('#101820', '#0b2a3a', '#000000')
    },
    async webGet(url) {
      if (!url.startsWith('https://geocoding-api.open-meteo.com/')) throw new Error('Background sources need the desktop app.')
      const results = [{ name: 'Dublin', admin1: 'Leinster', country: 'Ireland', latitude: 53.3331, longitude: -6.2489 }, { name: 'Dublin', admin1: 'Ohio', country: 'United States', latitude: 40.0992, longitude: -83.1141 }]
      return { status: 200, contentType: 'application/json', base64: btoa(JSON.stringify({ results })) }
    },
    async systemState() {
      return { ...sys }
    },
    async health() {
      return { memTotalMb: 1978, memFreeMb: 241, uptimeS: 11 * 86400 + 3600, tempC: 63, chip: 'mt5895', cores: 4 }
    },
    async setPrivateDns(host, _anyway) {
      sys.privateDnsMode = host ? 'hostname' : 'opportunistic'
      sys.privateDnsHost = host ?? ''
      return ok(host ? `Private DNS set to ${host}.` : 'Private DNS back to automatic.')
    },
    async clearCaches() {
      if (sys.storage) sys.storage = { ...sys.storage, freeKb: sys.storage.freeKb + 412000 }
      return ok("Cleared every app's cache: 402 MB back, 1210 MB free now.")
    },
    async appSizes() {
      await wait(600)
      const mb = 1024 * 1024
      const apps: AppSize[] = [
        { pkg: 'com.google.android.youtube.tv', app: 182 * mb, data: 96 * mb, cache: 140 * mb, state: 'enabled', updated: true },
        { pkg: 'com.netflix.ninja', app: 120 * mb, data: 210 * mb, cache: 35 * mb, state: 'enabled', updated: false },
        { pkg: 'com.sony.dtv.promos', app: 88 * mb, data: 12 * mb, cache: 4 * mb, state: 'disabled', updated: true },
        { pkg: 'com.amazon.amazonvideo.livingroom', app: 64 * mb, data: 40 * mb, cache: 22 * mb, state: 'enabled', updated: false },
        { pkg: 'com.google.android.apps.tv.dreamx', app: 30 * mb, data: 2 * mb, cache: 1 * mb, state: 'enabled', updated: true }
      ]
      return { storage: sys.storage, apps, source: 'diskstats' }
    },
    async removeUpdate(pkg) {
      await wait(700)
      return ok(`Removed the update to ${pkg}: 88 MB back. It stays switched off.`)
    },
    async sideloadInfo(path) {
      await wait(400)
      return { file: path.split('/').pop() ?? 'app.apk', size: 24_500_000, package: 'org.videolan.vlc', versionName: '3.6.4', installed: null }
    },
    async sideload() {
      for (let i = 1; i <= 20; i++) { await wait(80); progress.forEach((cb) => cb({ tool: 'sideload', received: i, total: 20, phase: 'install' })) }
      progress.forEach((cb) => cb({ tool: 'sideload', received: 1, total: 1, phase: 'done' }))
      return { ok: true, summary: "Installed org.videolan.vlc 3.6.4. It's in Home's app list now.", warnings: [] }
    },
    async openShelf() {
      await wait(400)
      return shelf
    },
    async installOpenShelf() {
      for (let i = 1; i <= 20; i++) { await wait(80); progress.forEach((cb) => cb({ tool: 'sideload', received: i, total: 20, phase: 'install' })) }
      progress.forEach((cb) => cb({ tool: 'sideload', received: 1, total: 1, phase: 'done' }))
      shelf = { installed: '0.10.0', latest: '0.10.0', update: false }
      return { ok: true, summary: 'Open Shelf 0.10.0 is on the TV. Open it from the app list to browse and install apps.', warnings: [] }
    },
    pathForFile(file) { return '/Users/you/Downloads/' + file.name },
    async fixScreensaver() {
      await wait(900)
      return { ok: true, summary: "Google's screensaver is back: 2 apps switched on again, and it is the screensaver now.", warnings: ["Choose your albums in the TV's Settings → System → Ambient mode."] }
    },
    async setMatchFrameRate(mode) {
      sys.matchFrameRate = String(mode)
      return ok(mode === 2 ? "The TV always matches a video's frame rate." : 'Frame rate setting changed.')
    },
    async setAnimationScale(scale) {
      sys.animationScale = String(scale)
      return ok(`Animation speed set to ${scale}x.`)
    },
    async key(code) {
      log('system', 'cmd', `input keyevent ${code}`)
    },
    async reboot() {
      log('system', 'cmd', 'reboot')
      setStatus({ state: 'idle' })
    },
    onLog(cb) {
      logs.add(cb)
      return () => logs.delete(cb)
    },
    onProgress(cb) {
      progress.add(cb)
      return () => progress.delete(cb)
    },
    onStatus(cb) {
      statuses.add(cb)
      return () => statuses.delete(cb)
    }
  }
  window.cytv = api
}

function gradientUrl(a: string, b: string, c: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 180
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const g = ctx.createLinearGradient(0, 0, 320, 180)
  g.addColorStop(0, a)
  g.addColorStop(0.55, b)
  g.addColorStop(1, c)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 320, 180)
  return canvas.toDataURL('image/jpeg', 0.8)
}
