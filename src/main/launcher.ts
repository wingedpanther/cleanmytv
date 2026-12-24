// Handing Home to CleanMyTV Home and back: the launcher handover from upstream's build-and-install.sh
// (start it first, switch off the stock launcher, check where Home landed, roll back if it didn't stick),
// plus removing the CleanYourTV launcher earlier versions of this app installed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from './tv'
import { log } from './log'
import { paths } from './paths'
import { ADB_OFF_LAUNCHERS, GOOGLE_LAUNCHERS, NOT_LAUNCHERS, OWN_LAUNCHERS, PROVISION, SETUPWRAITH, isOwnLauncher, lostNetworks, stockLaunchers, wifiOwner } from './debloat'
import type { ApplyResult, InstallResult } from '@shared/api'
import { t, UiError } from './i18n'
import { checkUsers, mustKeep } from './kept'

const TASK = 'install'
/** CleanMyTV Home, built from home/. */
export const HOME_PKG = 'io.github.wingedpanther.cleanmytv.home'
/** The CleanYourTV launcher that CleanMyTV 0.1.x installed. */
export const OLD_PKG = 'com.gathin.tvhome'
const OUR_LAUNCHERS = [OLD_PKG, HOME_PKG]
/** Fire OS keeps Home for this one: it can't be switched off, and set-home-activity is ignored. */
export const FIRE_LAUNCHER = 'com.amazon.tv.launcher'

/** The stock launcher couldn't be told apart from other apps that answer Home: the owner picks it (#39). */
export class StockUnknown extends Error {
  constructor(message: string, readonly candidates: string[]) {
    super(message)
  }
}

/** Apps that can be Home on the TV, minus ours and the ones that only stand in for a launcher. */
async function launcherCandidates(): Promise<string[]> {
  return (await T.homeClaimants()).filter((c) => !OUR_LAUNCHERS.includes(c) && !NOT_LAUNCHERS.includes(c) && c !== 'android')
}

/**
 * Which app owns Home differs by build, so ask the TV. A launcher this app or an upstream list knows is
 * taken as it is; otherwise the app that owns Home now is the stock one. `chosen` is the owner's pick.
 */
export async function detectStock(chosen?: string): Promise<string> {
  const known = stockLaunchers()
  if (chosen) {
    if (!(await launcherCandidates()).includes(chosen)) throw new UiError("{pkg} can't be Home on this TV, so it can't be the stock launcher.", { pkg: chosen })
    log(TASK, 'info', `stock launcher picked by hand: ${chosen}`)
    return chosen
  }
  const answer = await T.homeAnswer()
  const homePkg = answer.split('/')[0]
  if (known.includes(homePkg)) return homePkg
  if (OUR_LAUNCHERS.includes(homePkg)) {
    // Ours owns Home for now, but an enabled Google launcher takes it back (#27).
    const claims = await T.homeClaimants()
    const on = GOOGLE_LAUNCHERS.find((k) => claims.includes(k))
    if (on) {
      log(TASK, 'info', `Home belongs to ${homePkg}, but ${on} is still on and can take Home back; it will be switched off.`)
      return on
    }
    log(TASK, 'info', `Home belongs to ${homePkg}, so the stock launcher is already off; nothing will be disabled.`)
    return 'none'
  }
  if (homePkg === SETUPWRAITH) {
    throw new UiError("Home resolves to Google TV's setup wizard. Add com.google.android.tungsten.setupwraith to your cleanup list, apply it, then install again.")
  }
  const candidates = await launcherCandidates()
  // Projectivy and the like are launchers the owner installed, never the TV's own (#221).
  const others = candidates.filter((c) => !isOwnLauncher(c))
  if (isOwnLauncher(homePkg)) {
    const found = known.filter((k) => others.includes(k))
    const pick = found.length === 1 ? found[0] : !found.length && others.length === 1 ? others[0] : !found.length && !others.length ? 'none' : null
    if (pick) {
      log(TASK, 'info', pick === 'none'
        ? `Home belongs to ${OWN_LAUNCHERS[homePkg]} (${homePkg}), and no other launcher is on; nothing will be disabled.`
        : `Home belongs to ${OWN_LAUNCHERS[homePkg]} (${homePkg}); the stock launcher is ${pick}.`)
      return pick
    }
    throw new StockUnknown(t("Home resolves to '{pkg}', so the app can't tell which app is the TV's own launcher.", { pkg: homePkg }), candidates)
  }
  if (homePkg === PROVISION) {
    // Snowa (#137): with the stock launcher already off, Android's setup app answers Home. The stock launcher
    // is the one known launcher still on, if any; otherwise nothing is left to switch off.
    const found = known.filter((k) => others.includes(k))
    if (found.length <= 1) {
      log(TASK, 'info', `Home is ${PROVISION}; the stock launcher is ${found[0] ?? 'already off'}.`)
      return found[0] ?? 'none'
    }
    throw new StockUnknown(t("Home resolves to '{pkg}', so the app can't tell which app is the TV's own launcher.", { pkg: homePkg }), candidates)
  }
  if (homePkg === 'android') {
    // Android's chooser: two launchers tie and no default is set. Take the one stock launcher among them.
    const found = known.filter((k) => others.includes(k))
    // Our own handover can leave the chooser: the stock launcher went off, and another launcher (Projectivy, say)
    // still ties with CleanMyTV Home. Nothing is left to switch off then, and the other launcher isn't the stock one.
    const mine = rememberedStock()
    if (!found.length && mine && !candidates.includes(mine) && (await T.homeClaimants()).some((c) => OUR_LAUNCHERS.includes(c))) {
      log(TASK, 'info', `Home is Android's chooser and ${mine} is already off; nothing will be disabled.`)
      return 'none'
    }
    // Only launchers the owner installed tie: the TV's own one is already off.
    if (!found.length && !others.length && candidates.length) {
      log(TASK, 'info', `Home is Android's chooser between ${candidates.join(', ')}, launchers the owner installed; nothing will be disabled.`)
      return 'none'
    }
    const pick = found.length === 1 ? found[0] : found.length === 0 && others.length === 1 ? others[0] : null
    if (pick) {
      log(TASK, 'info', `Home is Android's chooser; the stock launcher among the candidates is ${pick}.`)
      return pick
    }
    throw new StockUnknown(t("Home is Android's launcher chooser, and the app can't tell which one is the TV's own launcher."), candidates)
  }
  if (candidates.includes(homePkg)) {
    log(TASK, 'info', `Home belongs to ${homePkg}, which no list names; taking it as the stock launcher.`)
    return homePkg
  }
  throw new StockUnknown(homePkg
    ? t("Home resolves to '{pkg}', so the app can't tell which app is the TV's own launcher.", { pkg: homePkg })
    : t("Home resolves to 'nothing', so the app can't tell which app is the TV's own launcher."), candidates)
}

/**
 * What the handover switches off. Google's launchers take Home back, so they go, except on a TV that falls
 * over without its launcher (#132). Vendor launchers stay on, as upstream's STOCK_LAUNCHER=none does: on
 * many TVs they also run the remote's buttons or the inputs, and lists say to keep them. Snowa's Huma launcher
 * goes too: it switches USB debugging off whenever it starts (#137).
 */
export function toSwitchOff(stock: string): string {
  if (ADB_OFF_LAUNCHERS.includes(stock)) return stock
  return GOOGLE_LAUNCHERS.includes(stock) && stock !== mustKeep() ? stock : 'none'
}

// ---- the stock launcher of each TV, so Undo and the restart check find a vendor launcher again ----

const stockFile = (): string => join(paths.data, 'stock-launchers.json')

function tvKey(): string {
  const st = T.getStatus()
  return st.probe?.device || st.host || ''
}

function readStockFile(): Record<string, string> {
  try {
    return existsSync(stockFile()) ? (JSON.parse(readFileSync(stockFile(), 'utf8')) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

/** The stock launcher remembered for this TV. Versions before 0.15.6 could remember Projectivy and the like (#221). */
function rememberedStock(): string | undefined {
  const mine = readStockFile()[tvKey()]
  return mine && !isOwnLauncher(mine) ? mine : undefined
}

export function rememberStock(stock: string): void {
  const key = tvKey()
  if (!key || stock === 'none' || isOwnLauncher(stock) || !T.PACKAGE_RE.test(stock)) return
  const all = readStockFile()
  if (all[key] === stock) return
  all[key] = stock
  mkdirSync(paths.data, { recursive: true })
  writeFileSync(stockFile(), JSON.stringify(all, null, 2))
}

// The TVs whose setupwraith (or setup app, on Snowa) the handover switched off, so giving Home back turns it on again.
type OffForHome = 'setupwraith' | 'provision'
const offFile = (what: OffForHome): string => join(paths.data, `${what}-off.json`)

function offOn(what: OffForHome): string[] {
  try {
    return existsSync(offFile(what)) ? (JSON.parse(readFileSync(offFile(what), 'utf8')) as string[]) : []
  } catch {
    return []
  }
}

function rememberOff(what: OffForHome, off: boolean): void {
  const key = tvKey()
  if (!key) return
  const rest = offOn(what).filter((k) => k !== key)
  mkdirSync(paths.data, { recursive: true })
  writeFileSync(offFile(what), JSON.stringify(off ? [...rest, key] : rest, null, 2))
}

const wraithOff = (): string[] => offOn('setupwraith')
const rememberWraith = (off: boolean): void => rememberOff('setupwraith', off)

/** Turns setupwraith back on if the handover switched it off on this TV. Google TV's own launcher needs it (#88). */
export async function wraithBack(): Promise<void> {
  if (!wraithOff().includes(tvKey())) return
  await T.sh(TASK, `pm enable --user 0 ${SETUPWRAITH}`)
  rememberWraith(false)
}

/** This TV's stock launcher: the one remembered from the handover, else a known one that is installed. */
export function stockOnTv(installed: Set<string>): string | undefined {
  const mine = rememberedStock()
  if (mine && installed.has(mine)) return mine
  return stockLaunchers().find((p) => installed.has(p))
}

export async function rollback(stock: string): Promise<boolean> {
  if (stock === 'none') return false
  try {
    await T.sh(TASK, `pm enable --user 0 ${stock}`)
    await T.sh(TASK, `cmd package set-home-activity --user 0 $(${T.HOME_QUERY} ${stock} | tail -n 1)`)
    const back = await T.homeComponent()
    if (back?.startsWith(stock + '/')) {
      log(TASK, 'ok', `${stock} owns Home again.`)
      return true
    }
  } catch (e) {
    log(TASK, 'error', `rollback failed: ${(e as Error).message}`)
  }
  return false
}

/**
 * Makes `main` Home: switches off `stock` (unless 'none'), sets the preference, and checks where Home
 * landed. Android drops the preference whenever the set of HOME apps changes, and on Google TV the next
 * candidate can be the setup wizard, which crash-loops; so anything but `main` puts the old Home back.
 * Returns null on success, or the result to show.
 */
/**
 * A second launcher (Projectivy, say) can keep claiming Home, and then Android answers with its chooser even
 * though the Home preference took: a Home press asks which one to use. Rolling back there undid a working
 * handover. The chooser alone proves nothing, since CleanMyTV Home claims Home whenever it's installed, so
 * set-home-activity must also have said Success, and the new launcher must be one of the choices.
 */
export function keepsChooser(answer: string, setOut: string, claimants: string[], pkg: string): boolean {
  const chooser = answer === 'android' || answer.startsWith('android/')
  return chooser && /\bSuccess\b/.test(setOut) && claimants.includes(pkg)
}

/** `failed` when Home didn't move; `notes` for the owner when it did. */
export async function handOver(stock: string, main: string): Promise<{ failed: InstallResult | null; notes: string[] }> {
  const previous = await T.homeComponent().catch(() => null)
  const wraith = { off: false, provision: false }
  try {
    return await handOverSteps(stock, main, previous, wraith)
  } catch (e) {
    // The TV stopped answering, or a command timed out, after the stock launcher may already be off (D6). Put
    // back what can be put back, so the TV isn't left with no Home, and say what to run if that fails too.
    log(TASK, 'error', `handover stopped: ${(e as Error).message}`)
    if (wraith.off) await T.sh(TASK, `pm enable --user 0 ${SETUPWRAITH}`).catch(() => '')
    if (wraith.provision) await T.sh(TASK, `pm enable --user 0 ${PROVISION}`).catch(() => '')
    const back = stock !== 'none' && (await rollback(stock))
    return {
      failed: {
        ok: false,
        summary: t('The TV stopped answering while Home was switched.'),
        warnings: [
          back ? t('{pkg} was put back as Home.', { pkg: stock })
            : stock !== 'none' ? t('Could not give Home back automatically. Run: {command}', { command: `pm enable --user 0 ${stock}` }) : t('Could not put the previous Home back automatically.'),
          ...adbOffNote(stock),
          (e as Error).message
        ]
      },
      notes: []
    }
  }
}

/** Said when a launcher that switches USB debugging off comes back as Home (#137). */
function adbOffNote(stock: string): string[] {
  return ADB_OFF_LAUNCHERS.includes(stock)
    ? [t('{pkg} switches Developer options and USB debugging off when it starts. Turn them on again on the TV before you try again.', { pkg: stock })]
    : []
}

async function handOverSteps(stock: string, main: string, previous: string | null, wraithState: { off: boolean; provision: boolean }): Promise<{ failed: InstallResult | null; notes: string[] }> {
  const pkg = main.split('/')[0]
  let [, , setOut] = await T.batch(TASK, [
    `cmd package compile -m speed -f ${pkg}`,
    stock === 'none' ? 'echo stock launcher left alone' : `pm disable-user --user 0 ${stock}`,
    `cmd package set-home-activity --user 0 ${main}`
  ])
  let now: string | null = null
  try { now = await T.homeComponent() } catch { now = null }
  // Google TV 14: with the stock launcher off, setupwraith's RecoveryActivity outranks the Home preference,
  // and Clean up keeps setupwraith on until CleanMyTV Home is Home (#40). So it goes here, once `main` has
  // started, unless the saved Wi-Fi is its: that network would be deleted with it.
  let wraith: 'off' | 'setupwraith' | 'unknown' | null = null
  let lostWifi = 0
  if (stock !== 'none' && now?.startsWith(SETUPWRAITH + '/')) {
    const { owner, lost } = await wifiOwner(TASK)
    if (owner === 'system') {
      lostWifi = lost
      log(TASK, 'info', `${SETUPWRAITH} took Home; switching it off too`)
      wraithState.off = true
      ;[, setOut] = await T.batch(TASK, [`pm disable-user --user 0 ${SETUPWRAITH}`, `cmd package set-home-activity --user 0 ${main}`])
      wraith = 'off'
      try { now = await T.homeComponent() } catch { now = null }
    } else {
      wraith = owner
    }
  }
  // Snowa (#137): with the stock launcher off, Android's setup app answers Home ahead of the Home setting. It
  // goes too, after the TV is marked as set up, as the setup app does itself when it finishes: Android ignores
  // the Home button on a TV that isn't.
  if (now?.startsWith(PROVISION + '/')) {
    log(TASK, 'info', `${PROVISION} took Home; marking setup as done and switching it off too`)
    wraithState.provision = true
    ;[, , , setOut] = await T.batch(TASK, [
      'settings put global device_provisioned 1',
      'settings put secure user_setup_complete 1',
      `pm disable-user --user 0 ${PROVISION}`,
      `cmd package set-home-activity --user 0 ${main}`
    ])
    try { now = await T.homeComponent() } catch { now = null }
  }
  const chooser = !now?.startsWith(pkg + '/') && keepsChooser(now ?? (await T.homeAnswer().catch(() => '')), setOut ?? '', await T.homeClaimants().catch(() => []), pkg)
  if (now?.startsWith(pkg + '/') || chooser) {
    log(TASK, 'ok', chooser ? `Home is Android's chooser; set-home-activity said Success and ${pkg} is among the launchers, so the handover stays` : `Home now resolves to ${now}`)
    if (wraith === 'off') rememberWraith(true)
    if (wraithState.provision) rememberOff('provision', true)
    const ask = chooser ? [t('Another launcher also claims Home, so the TV may ask which one to use when you press Home. Pick CleanMyTV Home, then Always.')] : []
    return { failed: null, notes: [...ask, ...(wraith === 'off' ? lostNetworks(lostWifi) : [])] }
  }
  if (wraith === 'off') await T.sh(TASK, `pm enable --user 0 ${SETUPWRAITH}`).catch(() => '')
  if (wraithState.provision) await T.sh(TASK, `pm enable --user 0 ${PROVISION}`).catch(() => '')
  let back = false
  if (stock !== 'none') back = await rollback(stock)
  // No '$' here, unlike homeComponent(): the value goes into a shell command.
  else if (previous && /^[A-Za-z_][\w.]*\/[\w.]+$/.test(previous) && previous !== now) {
    await T.sh(TASK, `cmd package set-home-activity --user 0 ${previous}`).catch(() => '')
    back = (await T.homeComponent().catch(() => null)) === previous
  }
  const was = stock !== 'none' ? stock : previous
  const failed: InstallResult = {
    ok: false,
    summary: now ? t('Home resolves to {now}, not to the new launcher.', { now }) : t('The TV stopped answering while Home was switched.'),
    warnings: [
      back
        ? was ? t('{pkg} was put back as Home.', { pkg: was }) : t('the previous launcher was put back as Home.')
        : stock !== 'none' ? t('Could not give Home back automatically. Run: {command}', { command: `pm enable --user 0 ${stock}` }) : t('Could not put the previous Home back automatically.'),
      ...(back && stock !== 'none' ? adbOffNote(stock) : []),
      ...(wraith === 'setupwraith'
        ? [t("Google TV's setup wizard (setupwraith) takes Home here, so it has to go, but your saved Wi-Fi network belongs to it and would be deleted with it. On the TV, forget the network and join it again in Settings > Network & Internet, then install again.")]
        : wraith === 'unknown'
          ? [t("Google TV's setup wizard (setupwraith) takes Home here, and the app couldn't check who owns your saved Wi-Fi, so it stayed on. Try again. On Ethernet, switch it off in Clean up with the safety overrides, then install again.")]
          : wraith === 'off'
            ? [t("{pkg} was switched off and Home still didn't stick, so it is back on.", { pkg: SETUPWRAITH })]
            : [])
    ]
  }
  return { failed, notes: [] }
}

/**
 * Starts an installed launcher, and only if it comes up, makes it Home. A stock launcher that is still on
 * gets switched off too: on Google TV it otherwise keeps Home (#27).
 */
export async function switchTo(main: string, chosen?: string): Promise<ApplyResult> {
  await checkUsers((await T.packageSets()).installed)
  let stock: string
  try {
    stock = await detectStock(chosen)
  } catch (e) {
    if (e instanceof StockUnknown) return { ok: false, summary: e.message, warnings: [], stockChoices: e.candidates }
    throw e
  }
  const start = await T.sh(TASK, `am start -W -n ${main}`)
  if (!start.includes('Status: ok') || /^Error/im.test(start)) {
    return { ok: false, summary: t('That launcher did not start, so Home was left as it was.'), warnings: [start.trim()] }
  }
  const { failed, notes } = await handOver(toSwitchOff(stock), main)
  if (!failed) rememberStock(stock)
  return failed ?? { ok: true, summary: t('Switched. Press Home on the remote to see it.'), warnings: notes }
}

/** Takes a package's accessibility services out of the TV's enabled list, keeping everyone else's. */
export async function dropServices(pkg: string): Promise<void> {
  const services = (await T.tv().shell('settings get secure enabled_accessibility_services')).trim()
  if (!services.includes(pkg + '/')) return
  // Only well-formed components go back into a shell command.
  const rest = services.split(':').filter((c) => c && c !== 'null' && !c.startsWith(pkg + '/') && /^[A-Za-z_][\w.]*\/[\w.]+$/.test(c))
  await T.sh(TASK, rest.length ? `settings put secure enabled_accessibility_services ${rest.join(':')}` : 'settings delete secure enabled_accessibility_services')
}

/** Adds a service to the TV's enabled list (once) and switches accessibility on. */
export async function addService(component: string): Promise<void> {
  if (!/^[A-Za-z_][\w.]*\/[\w.]+$/.test(component)) throw new Error(`not a component: ${component}`)
  const services = (await T.tv().shell('settings get secure enabled_accessibility_services')).trim()
  const list = services.split(':').filter((c) => c && c !== 'null' && /^[A-Za-z_][\w.]*\/[\w.]+$/.test(c))
  if (!list.includes(component)) list.push(component)
  await T.sh(TASK, `settings put secure enabled_accessibility_services ${list.join(':')}`)
  await T.sh(TASK, 'settings put secure accessibility_enabled 1')
}

/**
 * Uninstalls the CleanYourTV launcher once it no longer owns Home, and takes its accessibility services
 * and Clock screensaver out of the TV settings so nothing points at an app that is gone.
 */
export async function removeOld(): Promise<ApplyResult> {
  const { installed } = await T.packageSets()
  if (!installed.has(OLD_PKG)) return { ok: true, summary: t('The CleanYourTV launcher is not on this TV.'), warnings: [] }
  const home = await T.homeComponent()
  if (home?.startsWith(OLD_PKG + '/')) {
    return { ok: false, summary: t('The CleanYourTV launcher is still Home. Switch to CleanMyTV Home first, then remove it.'), warnings: [] }
  }
  await dropServices(OLD_PKG)
  if ((await T.tv().shell('settings get secure screensaver_components')).includes(OLD_PKG)) {
    await T.sh(TASK, 'settings delete secure screensaver_components')
  }
  const out = await T.sh(TASK, `pm uninstall ${OLD_PKG}`)
  return out.includes('Success')
    ? { ok: true, summary: t('The CleanYourTV launcher is removed from the TV.'), warnings: [] }
    : { ok: false, summary: t('The TV did not remove the CleanYourTV launcher.'), warnings: [out.trim()] }
}

/**
 * Launchers the owner installed, such as one put on with Install an app (#82): every app that can be Home,
 * minus ours, the TV's own and the ones that only stand in for a launcher.
 */
export async function otherLaunchers(): Promise<string[]> {
  const stock = stockLaunchers()
  return (await launcherCandidates()).filter((c) => !stock.includes(c))
}

/**
 * Makes another installed launcher Home, the same careful way as CleanMyTV Home: it has to start first, the
 * TV's own launcher goes off, and the old Home comes back if the switch doesn't stick. CleanMyTV Home stays
 * installed; its remote buttons and app lock stop, since they come with it.
 */
export async function useOther(pkg: string): Promise<ApplyResult> {
  if (!(await otherLaunchers()).includes(pkg)) return { ok: false, summary: t("{pkg} can't be Home on this TV.", { pkg }), warnings: [] }
  const main = (await T.tv().shell(`${T.HOME_QUERY} ${pkg} | tail -n 1`)).trim()
  // No '$': the component goes into a shell command.
  if (!/^[A-Za-z_][\w.]*\/[\w.]+$/.test(main) || !main.startsWith(pkg + '/')) return { ok: false, summary: t("Couldn't find the home screen in {pkg}.", { pkg }), warnings: [main] }
  const result = await switchTo(main)
  if (result.ok) {
    await dropServices(HOME_PKG)
    const ours = (await T.packageSets()).installed.has(HOME_PKG)
    return { ...result, summary: ours ? t('{pkg} is Home now. CleanMyTV Home stays installed; use it again from this tab.', { pkg }) : t('{pkg} is Home now. Give Home back to the stock launcher from this tab.', { pkg }) }
  }
  return result
}

export async function useStock(): Promise<ApplyResult> {
  const { installed } = await T.packageSets()
  // Fire OS never gave Home away; CleanMyTV Home only stops coming back in front of Amazon's.
  if (installed.has(FIRE_LAUNCHER)) {
    await dropServices(HOME_PKG)
    return { ok: true, summary: t("Amazon's home screen stays in front now. CleanMyTV Home stays installed; use it again from the Home screen step."), warnings: [] }
  }
  const stock = stockOnTv(installed)
  if (!stock) return { ok: false, summary: t('No stock launcher this app knows is installed on the TV.'), warnings: [] }
  const ok = await rollback(stock)
  // The stock launcher is back: CleanMyTV Home's remote-button service goes with it, and setupwraith comes
  // back if the handover switched it off. The stock launcher outranks it, so Home stays put.
  if (ok) await dropServices(HOME_PKG)
  if (ok && wraithOff().includes(tvKey()) && installed.has(SETUPWRAITH)) {
    await T.sh(TASK, `pm enable --user 0 ${SETUPWRAITH}`)
    rememberWraith(false)
  }
  if (ok && offOn('provision').includes(tvKey()) && installed.has(PROVISION)) {
    await T.sh(TASK, `pm enable --user 0 ${PROVISION}`).catch(() => '')
    rememberOff('provision', false)
  }
  return ok
    ? { ok, summary: t('{pkg} is Home again. CleanMyTV Home stays installed; use it again from the Home screen step.', { pkg: stock }), warnings: adbOffNote(stock) }
    : { ok, summary: t("Could not make {pkg} Home. Pick it in the TV's home settings.", { pkg: stock }), warnings: [] }
}
