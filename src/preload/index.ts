import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { CytvApi, ConnStatus, DownloadProgress, LogLine } from '@shared/api'

// Every method of CytvApi except the event hooks is a plain invoke on a channel of the same name.
const methods = [
  'setLanguage', 'scan', 'discover', 'stopDiscovery', 'connect', 'disconnect', 'status', 'lastHost', 'reconnect', 'checkAdbClosed', 'bootCheck', 'stopJob', 'checkUpdate', 'dailyCheck', 'setDailyCheck', 'downloadUpdate', 'installUpdate', 'pair',
  'bugReport', 'saveReport', 'recordStart', 'recordStop', 'recordCancel', 'shareInfo', 'checkup', 'checkupFix', 'checks', 'download',
  'lists', 'plan', 'tvPackages', 'applyDebloat', 'restore', 'keepOn', 'cameBack', 'brokeSteps', 'brokeFix', 'saveBackup', 'openBackup', 'restoreBackup',
  'useStockLauncher', 'otherLaunchers', 'useOtherLauncher', 'keepGoogleLauncher', 'removeOldLauncher', 'homeStatus', 'installHome', 'useHome', 'homeApps', 'readHomeConfig', 'setRemoteButtons', 'setLockPin', 'setAppLock', 'clearAppLock', 'themePackBegin', 'themePackPut', 'themePackEnd', 'themePackRemove', 'setSlides', 'slidesSaver', 'setTvNote', 'fireplace', 'fireplaceOwn', 'fireplaceVideo', 'homeKeys', 'screenTime', 'screenTimeClear', 'saveScreenTimeCsv', 'saveHomeLook', 'saveThemeOnTv', 'setHomeConfig', 'setHomeWallpaper', 'pictureToJpeg', 'applyHomeTheme', 'themeBackup', 'restoreThemeBackup', 'forgetThemeBackup', 'saveHomeTheme',
  'knownTvs', 'connectKnown', 'forgetTv', 'saveTvThumb',
  'screenshot', 'saveScreenshot', 'thumbShot', 'webGet',
  'systemState', 'health', 'setPrivateDns', 'setAnimationScale', 'setMatchFrameRate', 'fixScreensaver', 'sideloadInfo', 'sideload', 'openShelf', 'installOpenShelf', 'clearCaches', 'appSizes', 'removeUpdate', 'key', 'reboot'
] as const

function listen<T>(channel: string, cb: (value: T) => void): () => void {
  const handler = (_: unknown, value: T): void => cb(value)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api = Object.fromEntries(
  methods.map((name) => [name, (...args: unknown[]) => ipcRenderer.invoke(name, ...args)])
) as unknown as CytvApi

api.platform = process.platform as CytvApi['platform']
api.pathForFile = (file) => webUtils.getPathForFile(file)
api.onLog = (cb) => listen<LogLine>('log', cb)
api.onProgress = (cb) => listen<DownloadProgress>('progress', cb)
api.onStatus = (cb) => listen<ConnStatus>('status', cb)

contextBridge.exposeInMainWorld('cytv', api)
