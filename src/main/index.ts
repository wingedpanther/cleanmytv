import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, Notification, session, shell, Tray, type SaveDialogOptions } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { configurePaths, paths } from './paths'
import { log, setSinks } from './log'
import * as T from './tv'
import * as debloat from './debloat'
import * as launcher from './launcher'
import { daysBetween, screenTimeCsv } from '@shared/screentime'
import * as system from './system'
import * as sideload from './sideload'
import * as tools from './toolchain'
import { discover, stopDiscovery } from './discover'
import { localSubnets, scan } from './scan'
import { reconnect } from './reconnect'
import { bootCheck } from './bootcheck'
import * as stops from './stop'
import { check as checkUpdate, isNewer, type UpdateCache } from './updates'
import * as updater from './updater'
import { toJpeg } from './picture'
import { autoConnect, forgetTv, listTvs, rememberTv, setThumb } from './tvlist'
import * as web from './web'
import * as home from './home'
import * as themes from './themes'
import { THEME_EXT, themeFileName } from '@shared/themes'
import { isSymptom } from '@shared/symptoms'
import { bugReport, fullReport } from './report'
import * as storage from './storage'
import * as backup from './backup'
import { tellHome } from './switchedoff'
import * as record from './record'
import * as share from './sharelist'
import * as checkup from './checkup'
import * as broke from './broke'
import * as daily from './dailycheck'
import { englishOf, languageFromLocale, setLanguage, t, UiError } from './i18n'
import type { CheckItem, ConnStatus, CytvApi, KnownTv } from '@shared/api'

let win: BrowserWindow | null = null
/** The new version's installer once it is downloaded and checked. */
let updateFile: string | null = null
/** The first update check of each launch asks GitHub, whatever the cache says. */
let askedGitHub = false

interface Settings {
  lastHost?: string
  /** The TV that answered there, to notice a different device at the same address. */
  lastDevice?: string
  lastModel?: string
  lastId?: string
  /** Every TV connected before. With more than one, the app waits for the user to pick. */
  tvs?: KnownTv[]
  update?: UpdateCache
  /** Check each TV once a day for apps that came back on, and keep running with the window closed. */
  daily?: boolean
  dailyState?: daily.DailyState
}

function readSettings(): Settings {
  try { return JSON.parse(readFileSync(paths.settings, 'utf8')) } catch { return {} }
}

function writeSettings(s: Settings): void {
  mkdirSync(paths.data, { recursive: true })
  writeFileSync(paths.settings, JSON.stringify(s, null, 2))
}

const knownTvs = (): KnownTv[] => listTvs(readSettings())
/** A TV that connected: remembered, and CleanMyTV Home told what stays switched off, in the background. */
const remember = (host: string, st: ConnStatus): void => {
  const s = rememberTv(readSettings(), host, st)
  // Connected by hand, so Allow is done: the daily check may try this TV again.
  if (s.dailyState) s.dailyState = daily.connectedByHand(s.dailyState, { host, id: st.probe?.id, device: st.probe?.device, model: st.probe?.model })
  writeSettings(s)
  void tellHome()
}

/** The save dialog over the window, or on its own when the window is gone. */
async function saveDialog(opts: SaveDialogOptions): Promise<string | null> {
  const r = win && !win.isDestroyed() ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
  return r.canceled || !r.filePath ? null : r.filePath
}

/** The connected TV's model and today's date, for file names. */
function fileTag(): string {
  const model = (T.getStatus().probe?.model ?? 'no-tv').replace(/[^\w-]+/g, '-').toLowerCase()
  return `${model}-${new Date().toISOString().slice(0, 10)}`
}

async function checks(): Promise<CheckItem[]> {
  const st = T.getStatus()
  const connected = st.state === 'connected'
  return [
    {
      id: 'network', label: t('Local network'),
      ...(localSubnets().length
        ? { status: 'ok', detail: t('This computer is on {nets}.', { nets: localSubnets().map((n) => n + '.x').join(', ') }) }
        : { status: 'missing', detail: t('No home network found. Join the same Wi-Fi or Ethernet as the TV.') })
    },
    {
      id: 'tv', label: t('TV with network debugging on'),
      ...(connected
        ? { status: 'ok', detail: t('{tv} at {host}', { tv: `${st.probe?.manufacturer} ${st.probe?.model}`, host: st.host ?? '' }) }
        : { status: 'missing', detail: t('Turn on Developer options and USB debugging on the TV, then find it below.') })
    },
    {
      id: 'auth', label: t('This computer allowed on the TV'),
      ...(connected
        ? { status: 'ok', detail: t('The TV accepted this computer.') }
        : st.state === 'waiting-auth'
          ? { status: 'checking', detail: t('Choose Allow on the TV.') }
          : { status: 'missing', detail: t('The TV asks once, the first time you connect.') })
    },
    {
      id: 'platform-tools', label: t("Google's adb (only for Wireless debugging pairing)"),
      ...(tools.platformToolsReady() ? { status: 'ok', detail: tools.adbPath() } : { status: 'optional', detail: t('About 15 MB. Some Google TVs need a one-time pairing code.'), download: 'platform-tools' })
    }
  ] as CheckItem[]
}

type Handlers = { [K in keyof CytvApi as CytvApi[K] extends (...a: never[]) => Promise<unknown> ? K : never]: CytvApi[K] }

/**
 * Calls that change the TV and take a while. While one runs, the TV isn't switched or dropped, and closing the
 * window asks first: either used to cut a clean-up or an install off halfway (D7).
 */
const JOBS = new Set(['applyDebloat', 'restore', 'brokeFix', 'restoreBackup', 'checkupFix', 'useStockLauncher', 'useOtherLauncher', 'keepGoogleLauncher',
  'removeOldLauncher', 'installHome', 'useHome', 'applyHomeTheme', 'restoreThemeBackup', 'setHomeWallpaper', 'setSlides', 'fireplace', 'sideload',
  'installOpenShelf', 'clearCaches', 'removeUpdate', 'fireplaceOwn'])
let jobs = 0

/** True, after telling the owner, when a job is running and the TV must stay as it is. */
function busyWithTv(): boolean {
  if (jobs === 0) return false
  if (win) void dialog.showMessageBox(win, { type: 'info', message: t("CleanMyTV is still changing this TV. Wait until it's done.") })
  return true
}

const handlers: Omit<Handlers, 'onLog' | 'onProgress' | 'onStatus'> = {
  setLanguage: async (lang) => setLanguage(lang),
  scan: () => scan(),
  discover: () => discover(),
  stopDiscovery: async () => stopDiscovery(),
  connect: async (host) => {
    if (busyWithTv()) return T.getStatus()
    const s = await T.connect(host)
    if (s.state === 'connected') remember(host.trim(), s)
    return s
  },
  // Only the saved address; T.connect, not handlers.connect, so a wrong device is never saved. With more
  // than one TV known, nothing connects by itself: the user picks.
  reconnect: async () => {
    if (!autoConnect(readSettings())) return null
    const s = await reconnect(readSettings(), { connect: T.connect, disconnect: T.disconnect, report: T.report })
    if (s?.state === 'connected') remember(s.host ?? readSettings().lastHost!, s)
    return s
  },
  knownTvs: async () => knownTvs(),
  connectKnown: async (host) => {
    if (busyWithTv()) return T.getStatus()
    const tv = knownTvs().find((t) => t.host === host)
    if (!tv) throw new UiError('That TV is not in the list.')
    const s = await reconnect({ lastHost: tv.host, lastDevice: tv.device, lastModel: tv.model, lastId: tv.id }, { connect: T.connect, disconnect: T.disconnect, report: T.report })
    if (s?.state === 'connected') remember(tv.host, s)
    return s ?? T.getStatus()
  },
  forgetTv: async (host) => {
    writeSettings(forgetTv(readSettings(), host))
    return knownTvs()
  },
  saveTvThumb: async (host, dataUrl) => {
    writeSettings(setThumb(readSettings(), host, dataUrl))
    return knownTvs()
  },

  disconnect: async () => { if (!busyWithTv()) T.disconnect() },
  status: async () => T.getStatus(),
  lastHost: async () => readSettings().lastHost ?? null,
  checkAdbClosed: (host) => system.adbClosed(host),
  bootCheck: () => bootCheck(),
  stopJob: async (job) => stops.stop(String(job)),
  checkUpdate: async (force) => {
    const s = readSettings()
    const { info, cache } = await checkUpdate(app.getVersion(), s.update ?? {}, Date.now(), fetch, force === true || !askedGitHub)
    askedGitHub = true
    if (cache !== s.update) writeSettings({ ...readSettings(), update: cache })
    return { ...info, canInstall: app.isPackaged && !!updater.assetName(info.latest ?? '', process.platform, process.arch) }
  },
  downloadUpdate: async () => {
    const latest = readSettings().update?.latest
    if (!latest || !isNewer(latest, app.getVersion())) return { ok: false, summary: t('There is no newer version to download.'), warnings: [] }
    updateFile = await updater.download(latest, { platform: process.platform, arch: process.arch, dir: join(paths.data, 'updates') })
    return { ok: true, summary: t('Version {v} is downloaded and checked.', { v: latest }), warnings: [] }
  },
  installUpdate: async () => {
    if (!updateFile) return { ok: false, summary: t('Download the update first.'), warnings: [] }
    return updater.install(updateFile, { platform: process.platform, exe: app.getPath('exe'), dir: join(paths.data, 'updates'), quit: () => app.quit(), openPath: (p) => shell.openPath(p) })
  },
  // The pairing form connects once this returns. Connecting here too would do it twice.
  pair: (host, pairPort, code, connectPort) => tools.pair(host, pairPort, code, connectPort),
  bugReport: () => bugReport(app.getVersion()),
  saveReport: async () => {
    const text = await fullReport(app.getVersion())
    const path = await saveDialog({ title: t('Save the report'), defaultPath: join(app.getPath('downloads'), `cleanmytv-report-${fileTag()}.txt`), filters: [{ name: t('Text'), extensions: ['txt'] }] })
    if (!path) return null
    writeFileSync(path, text)
    shell.showItemInFolder(path)
    return path
  },
  recordStart: () => record.start(),
  recordStop: async () => {
    const text = await record.stop(await bugReport(app.getVersion()))
    const model = (T.getStatus().probe?.model ?? 'tv').replace(/[^\w-]+/g, '-').toLowerCase()
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
    const opts = { title: t('Save the TV log'), defaultPath: join(app.getPath('documents'), `cleanmytv-log-${model}-${stamp}.txt`), filters: [{ name: t('Text'), extensions: ['txt'] }] }
    const r = win && !win.isDestroyed() ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
    if (r.canceled || !r.filePath) return null
    writeFileSync(r.filePath, text)
    shell.showItemInFolder(r.filePath)
    return r.filePath
  },
  recordCancel: async () => record.cancel(),
  shareInfo: () => share.info(app.getVersion()),
  checkup: () => checkup.run(),
  checkupFix: async (id) => { await checkup.fix(id); return checkup.run() },
  checks,
  // A packaged app only ever needs platform-tools (pairing); the JDK and SDK are for building Home from source (D13).
  download: (tool) => (app.isPackaged && tool !== 'platform-tools'
    ? Promise.resolve({ ok: false, summary: t('That download is only for building CleanMyTV Home from source.'), warnings: [] })
    : tools.get(tool)),
  lists: async () => debloat.lists(T.getStatus().probe),
  plan: (id) => debloat.plan(id),
  tvPackages: () => debloat.tvPackages(),
  applyDebloat: async (req) => {
    const r = await debloat.apply(req)
    await tellHome()
    return r
  },
  restore: async (id) => {
    const r = await debloat.restore(id)
    await tellHome()
    return r
  },
  keepOn: (id, pkgs) => debloat.keepOn(String(id), Array.isArray(pkgs) ? pkgs.map(String) : []),
  cameBack: async () => (await debloat.switchedOff()).back,
  brokeSteps: async (id) => {
    if (!isSymptom(id)) throw new Error(`not a symptom: ${String(id)}`)
    return broke.steps(id)
  },
  brokeFix: async (id, pkgs) => {
    if (!isSymptom(id)) throw new Error(`not a symptom: ${String(id)}`)
    const r = await broke.fix(id, Array.isArray(pkgs) ? pkgs.filter((p): p is string => typeof p === 'string') : [])
    await tellHome()
    return r
  },
  saveBackup: async () => {
    const data = await backup.make(app.getVersion())
    const path = await saveDialog({ title: t('Save the backup'), defaultPath: join(app.getPath('documents'), `cleanmytv-backup-${fileTag()}.json`), filters: [{ name: t('CleanMyTV backup'), extensions: ['json'] }] })
    if (!path) return null
    writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
    return path
  },
  openBackup: async () => {
    const opts = { title: t('Open a backup'), defaultPath: app.getPath('documents'), filters: [{ name: t('CleanMyTV backup'), extensions: ['json'] }], properties: ['openFile' as const] }
    const r = win && !win.isDestroyed() ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    return r.canceled || !r.filePaths[0] ? null : backup.open(r.filePaths[0])
  },
  restoreBackup: async () => {
    const r = await backup.restore()
    await tellHome()
    return r
  },
  useStockLauncher: async () => home.leftHome(await launcher.useStock()),
  otherLaunchers: () => launcher.otherLaunchers(),
  useOtherLauncher: async (pkg) => home.leftHome(await launcher.useOther(String(pkg ?? ''))),
  keepGoogleLauncher: (on) => home.keepGoogleLauncher(on === true),
  removeOldLauncher: () => launcher.removeOld(),
  homeStatus: () => home.status(),
  installHome: async (stock) => {
    const r = await home.install(typeof stock === 'string' ? stock : undefined)
    if (r.ok) await tellHome()
    return r
  },
  useHome: async (stock) => {
    const st = await home.status()
    if (!st.installed) return { ok: false, summary: t('CleanMyTV Home is not installed yet.'), warnings: [] }
    return launcher.switchTo(`${launcher.HOME_PKG}/.MainActivity`, typeof stock === 'string' ? stock : undefined)
  },
  homeApps: () => home.apps(),
  readHomeConfig: () => home.readConfig(),
  readDesignDocument: () => home.readDesignDocument(),
  setDesignDocument: (document) => home.setDesignDocument(document),
  clearDesignDocument: () => home.clearDesignDocument(),
  setRemoteButtons: (on) => home.setRemoteButtons(on === true),
  setLockPin: (pin) => home.setLockPin(String(pin ?? '')),
  setAppLock: (on) => home.setAppLock(on === true),
  clearAppLock: () => home.clearAppLock(),
  themePackBegin: () => home.themePackBegin(),
  themePackPut: (item) => home.themePackPut(item),
  themePackEnd: (order) => home.themePackEnd(order),
  themePackRemove: () => home.themePackRemove(),
  setSlides: (jpegs) => home.setSlides(jpegs),
  slidesSaver: () => home.slidesSaver(),
  setTvNote: (text) => home.setNote(text),
  fireplace: (action) => home.fireplace(action === 'put' || action === 'saver' || action === 'remove' ? action : 'show'),
  fireplaceOwn: async () => {
    const opts = { title: t('Pick a video for the fireplace'), defaultPath: app.getPath('videos'), filters: [{ name: t('Videos'), extensions: ['mp4', 'm4v', 'mov', 'mkv', 'webm'] }], properties: ['openFile' as const] }
    const r = win && !win.isDestroyed() ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    return r.canceled || !r.filePaths[0] ? null : home.fireplaceOwn(r.filePaths[0])
  },
  fireplaceVideo: async () => home.fireplaceVideo(),
  homeKeys: () => home.keys(),
  screenTime: () => home.screenTime(),
  screenTimeClear: () => home.screenTimeClear(),
  saveScreenTimeCsv: async (from, to) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(from)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(to))) throw new UiError('Pick the days first.')
    const data = await home.screenTime()
    const names = new Map((await home.apps().catch(() => [])).map((a) => [a.pkg, a.label]))
    for (const [k, v] of Object.entries(data.names)) names.set(k, v)
    const csv = screenTimeCsv(daysBetween(data.days, from, to), (p) => names.get(p) ?? p)
    const path = await saveDialog({ title: t('Save the screen time'), defaultPath: join(app.getPath('documents'), `cleanmytv-screen-time-${from}-to-${to}.csv`), filters: [{ name: 'CSV', extensions: ['csv'] }] })
    if (!path) return null
    writeFileSync(path, csv)
    shell.showItemInFolder(path)
    return path
  },
  saveHomeLook: (slot) => home.saveLook(slot),
  saveThemeOnTv: (name) => home.saveThemeOnTv(String(name ?? '')),
  setHomeConfig: (change) => home.setConfig(change ?? {}),
  setHomeWallpaper: (jpeg) => home.setWallpaper(jpeg),
  pictureToJpeg: (bytes) => toJpeg(bytes),
  applyHomeTheme: (theme) => themes.apply(theme),
  themeBackup: () => themes.backup(),
  restoreThemeBackup: () => themes.restore(),
  forgetThemeBackup: async () => themes.forget(),
  saveHomeTheme: (name) =>
    themes.save(String(name ?? ''), async (n) => {
      const opts = { title: t('Save the theme'), defaultPath: join(app.getPath('documents'), themeFileName(n)), filters: [{ name: t('CleanMyTV theme'), extensions: [THEME_EXT] }] }
      const r = win && !win.isDestroyed() ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
      return r.canceled || !r.filePath ? null : r.filePath
    }),
  screenshot: () => system.screenshot(),
  saveScreenshot: async () => {
    const png = system.lastScreenshot()
    if (!png) return null
    const opts = { title: t('Save the snapshot'), defaultPath: join(app.getPath('pictures'), system.shotName()), filters: [{ name: t('PNG image'), extensions: ['png'] }] }
    const r = win && !win.isDestroyed() ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
    if (r.canceled || !r.filePath) return null
    writeFileSync(r.filePath, png)
    shell.showItemInFolder(r.filePath)
    return r.filePath
  },
  // Nobody asked for this one, so a TV that can't take it (a Mi Box S, on first connect) gets a note, not an error.
  thumbShot: () => system.screenshot().catch((e: Error) => {
    log('screenshot', 'info', `no picture of the TV screen for the list this time: ${e.message}`)
    return null
  }),
  webGet: (url) => web.get(String(url)),
  systemState: () => system.state(),
  health: () => system.health(),
  setPrivateDns: (host, anyway) => system.privateDns(host, anyway === true),
  setAnimationScale: (s) => system.animationScale(s),
  setMatchFrameRate: (m) => system.matchFrameRate(m),
  fixScreensaver: () => system.fixScreensaver(),
  sideloadInfo: (path) => sideload.inspect(String(path)),
  sideload: (path) => sideload.install(String(path)),
  openShelf: () => sideload.openShelf(),
  installOpenShelf: () => sideload.installOpenShelf(),
  clearCaches: () => system.clearCaches(),
  appSizes: () => storage.sizes(),
  removeUpdate: (pkg) => storage.removeUpdate(String(pkg ?? '')),
  key: (code) => system.key(code),
  reboot: () => system.reboot(),
  dailyCheck: async () => !!readSettings().daily,
  setDailyCheck: async (on) => {
    writeSettings({ ...readSettings(), daily: on === true })
    applyDaily()
    return !!readSettings().daily
  }
}

/** The window is up and showing: the owner is using the app, so the check doesn't connect behind their back. */
const windowShown = (): boolean => !!win && !win.isDestroyed() && win.isVisible()

function showWindow(): void {
  if (!win || win.isDestroyed()) return createWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

/**
 * Connects to a known TV for the check. A TV that shows the Allow prompt isn't waited on: the attempt stops
 * there and the check leaves that TV alone until the owner connects to it from the app.
 */
async function quietConnect(tv: KnownTv): Promise<ConnStatus | null> {
  let asked = false
  const watch = setInterval(() => { if (T.getStatus().state === 'waiting-auth') { asked = true; T.disconnect() } }, 250)
  try {
    const s = await reconnect({ lastHost: tv.host, lastDevice: tv.device, lastModel: tv.model, lastId: tv.id }, { connect: T.connect, disconnect: T.disconnect, report: (x) => x })
    return asked ? { state: 'waiting-auth', host: tv.host } : s
  } finally {
    clearInterval(watch)
  }
}

const tvName = (tv: KnownTv): string => [tv.manufacturer, tv.model].filter(Boolean).join(' ') || tv.host

const dailyDeps: daily.DailyDeps = {
  tvs: knownTvs,
  status: T.getStatus,
  connect: quietConnect,
  disconnect: T.disconnect,
  cameBack: async () => [...new Set((await debloat.switchedOff()).back.flatMap((b) => b.packages))].sort(),
  busy: (_tv, ours) => jobs > 0 || (windowShown() && !ours),
  notify: (tv, pkgs) => {
    log('daily', 'info', `${tvName(tv)}: on again: ${pkgs.join(', ')}`)
    if (!Notification.isSupported()) return
    const n = new Notification({
      title: t('{n} {n|app|apps} came back on {tv}', { n: pkgs.length, tv: tvName(tv) }),
      body: t('Probably after a system update. Open CleanMyTV, connect to the TV and press Switch them off again in Clean up.')
    })
    n.on('click', showWindow)
    n.show()
  },
  load: () => readSettings().dailyState ?? daily.emptyState(),
  save: (st) => writeSettings({ ...readSettings(), dailyState: st })
}

let dailyTimer: NodeJS.Timeout | null = null
let dailyRunning = false
let tray: Tray | null = null

async function dailyRound(): Promise<void> {
  if (dailyRunning || !readSettings().daily) return
  dailyRunning = true
  try {
    await daily.runOnce(dailyDeps)
  } catch (e) {
    log('daily', 'warn', englishOf(e))
  } finally {
    dailyRunning = false
  }
}

/**
 * Starts or stops the check to match the setting. On Windows and Linux a tray icon keeps the app reachable
 * with its window closed; a Mac keeps it in the Dock. Windows also starts it with the computer, window closed.
 */
function applyDaily(): void {
  const on = !!readSettings().daily
  if (on && !dailyTimer) {
    dailyTimer = setInterval(() => void dailyRound(), daily.EVERY)
    setTimeout(() => void dailyRound(), 2 * 60 * 1000)
  }
  if (!on && dailyTimer) {
    clearInterval(dailyTimer)
    dailyTimer = null
  }
  if (process.platform === 'win32' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, args: ['--background'] })
  if (process.platform === 'darwin') return
  if (on && !tray) {
    const icon = nativeImage.createFromPath(join(paths.resources, 'icon.png')).resize({ width: 16, height: 16 })
    tray = new Tray(icon)
    tray.setToolTip('CleanMyTV')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: t('Open CleanMyTV'), click: showWindow },
      { label: t('Quit'), click: () => app.quit() }
    ]))
    tray.on('click', showWindow)
  }
  if (!on && tray) {
    tray.destroy()
    tray = null
  }
}

function send(channel: string, value: unknown): void {
  if (win && !win.isDestroyed()) win.webContents.send(channel, value)
}

// The dev server URL is honoured only in a dev run; an installed app always loads its own files.
const devUrl = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined
const appPage = (): string => pathToFileURL(join(__dirname, '../renderer/index.html')).href

/** The bridge controls the TV, so only the app's own page may use it: never a navigated-to or framed page. */
function isAppUrl(url: string | undefined): boolean {
  if (!url) return false
  const bare = url.split('#')[0].split('?')[0]
  return devUrl ? new URL(url).origin === new URL(devUrl).origin : bare === appPage()
}

function createWindow(): void {
  const icon = process.platform === 'linux'
    ? [join(paths.resources, 'icon.png'), join(app.getAppPath(), 'build', 'icon.png')].find(existsSync)
    : undefined
  win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'CleanMyTV',
    backgroundColor: '#FFFFFF',
    show: false,
    ...(icon ? { icon } : {}),
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false }
  })
  // Nothing in the app navigates; links open in the system browser instead (below).
  win.webContents.on('will-navigate', (e, url) => { if (!isAppUrl(url)) e.preventDefault() })
  win.webContents.on('will-redirect', (e, url) => { if (!isAppUrl(url)) e.preventDefault() })
  win.webContents.on('will-attach-webview', (e) => e.preventDefault())
  win.once('ready-to-show', () => win?.show())
  win.on('close', (e) => {
    if (jobs === 0 || !win) return
    const pick = dialog.showMessageBoxSync(win, {
      type: 'warning', buttons: [t('Keep it open'), t('Close anyway')], defaultId: 0, cancelId: 0,
      message: t('CleanMyTV is still changing the TV. Closing now can leave the change half done.')
    })
    if (pick === 0) e.preventDefault()
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  if (devUrl) win.loadURL(devUrl)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

// One copy at a time: two would race on the key file and on the same TV connection.
const primary = app.requestSingleInstanceLock()
if (!primary) app.quit()
app.on('second-instance', showWindow)

app.whenReady().then(() => {
  if (!primary) return
  languageFromLocale(app.getLocale())
  // The app needs no camera, microphone, notifications or other web permissions.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false))
  // Packaged: lists and the APK sit in Contents/Resources (mac) or resources/ (Windows and Linux).
  configurePaths(app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'resources'), app.getPath('userData'))
  setSinks((line) => send('log', line), (p) => send('progress', p))
  T.init(paths.adbKey, (s: ConnStatus) => send('status', s))
  for (const [name, fn] of Object.entries(handlers)) {
    ipcMain.handle(name, async (e, ...args: unknown[]) => {
      if (!isAppUrl(e.senderFrame?.url)) throw new Error('blocked: this request did not come from the app window')
      const job = JOBS.has(name)
      if (job) jobs++
      try {
        return await (fn as (...a: unknown[]) => Promise<unknown>)(...args)
      } catch (e) {
        log(name, 'error', englishOf(e))
        throw e
      } finally {
        if (job) jobs--
      }
    })
  }
  if (process.platform === 'win32') app.setAppUserModelId('io.github.wingedpanther.cleanmytv')
  applyDaily()
  // Started with Windows for the daily check: no window until the owner opens one from the tray.
  if (!(process.argv.includes('--background') && readSettings().daily)) createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => {
  T.disconnect()
  // With the daily check on, the app stays running in the tray.
  if (process.platform !== 'darwin' && !readSettings().daily) app.quit()
})
