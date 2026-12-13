// The launcher an owner keeps on beside CleanMyTV Home, per TV: Google TV's, when apps need it (#99, #88).
// Clean up and a reinstall read it, so neither switches that launcher off again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from './tv'
import { paths } from './paths'
import { isSymptom, type SymptomId } from '@shared/symptoms'

const file = (): string => join(paths.data, 'kept-launchers.json')

function tvKey(): string {
  const st = T.getStatus()
  return st.probe?.device || st.host || ''
}

function all(): Record<string, string> {
  try {
    return existsSync(file()) ? (JSON.parse(readFileSync(file(), 'utf8')) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

// TVs that must keep Google TV's launcher on: switching it off brings the system down, and the Home key opens
// it whatever the Home setting says. CleanMyTV Home comes back in front of it instead, as on Fire TV. The
// Strong LEAP-NOVA stick (device CXR) restarts with system_server crashed (#132).
const MUST_KEEP: { device: string; manufacturer: string; pkg: string }[] = [
  { device: 'CXR', manufacturer: 'SkyworthDigital', pkg: 'com.google.android.apps.tv.launcherx' }
]

// TVs found to need Google TV's launcher for a reason only the TV can tell, per TV: see checkUsers().
const needsFile = (): string => join(paths.data, 'needs-launcher.json')

function allNeeds(): Record<string, string> {
  try {
    return existsSync(needsFile()) ? (JSON.parse(readFileSync(needsFile(), 'utf8')) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

/** The launcher the connected TV can't do without, if it's one of those. */
export function mustKeep(): string | undefined {
  const p = T.getStatus().probe
  const listed = p ? MUST_KEEP.find((m) => m.device === p.device && m.manufacturer === p.manufacturer)?.pkg : undefined
  const k = tvKey()
  const found = k ? allNeeds()[k] : undefined
  return listed ?? (found && T.PACKAGE_RE.test(found) ? found : undefined)
}

/** Why the connected TV keeps its launcher: it restarts without it, or its remote's app buttons need it. */
export function mustKeepWhy(): 'restarts' | 'users' | undefined {
  if (!mustKeep()) return undefined
  const k = tvKey()
  return k && allNeeds()[k] ? 'users' : 'restarts'
}

/** Skyworth and Coocaa's key service on their Google TV boards. */
export const SKYWORTH_KEYS = 'com.smartdevice.global.service'
const LAUNCHERX = 'com.google.android.apps.tv.launcherx'

/**
 * Skyworth and Coocaa Google TV boards: once the TV has a second Android user, their key service asks Google
 * TV's launcher something on every app button, and with the launcher off it crashes until the TV resets its
 * settings. Such a TV keeps the launcher on from then on, like the ones in MUST_KEEP. Run it before anything
 * decides whether to switch the launcher off; a TV with one user changes nothing.
 */
export async function checkUsers(installed: Set<string>): Promise<void> {
  const k = tvKey()
  if (!k || mustKeep() || !installed.has(LAUNCHERX) || !installed.has(SKYWORTH_KEYS)) return
  const out = await T.tv().shell('pm list users').catch(() => '')
  if (!needsForUsers(out)) return
  mkdirSync(paths.data, { recursive: true })
  writeFileSync(needsFile(), JSON.stringify({ ...allNeeds(), [k]: LAUNCHERX }, null, 2))
}

/** `pm list users` names more than one user. */
export const needsForUsers = (listUsers: string): boolean => (listUsers.match(/UserInfo\{/g) ?? []).length > 1

/** The launcher kept on for the connected TV, if any: by the owner's choice, or because the TV needs it. */
export function keptLauncher(): string | undefined {
  const k = tvKey()
  const pkg = k ? all()[k] : undefined
  return mustKeep() ?? (pkg && T.PACKAGE_RE.test(pkg) ? pkg : undefined)
}

/** Remembers `pkg` as kept on for the connected TV, or forgets it with null. */
export function keepLauncher(pkg: string | null): void {
  const k = tvKey()
  if (!k) return
  const { [k]: _old, ...rest } = all()
  mkdirSync(paths.data, { recursive: true })
  writeFileSync(file(), JSON.stringify(pkg ? { ...rest, [k]: pkg } : rest, null, 2))
}

// Packages "Something broke" turned back on, per TV, with the symptom: Clean up leaves them unticked from then
// on, so the next run doesn't switch them off again without the owner seeing it. Ticking one by hand and
// applying forgets it.
const turnedFile = (): string => join(paths.data, 'turned-back-on.json')

function allTurned(): Record<string, Record<string, SymptomId>> {
  try {
    return existsSync(turnedFile()) ? (JSON.parse(readFileSync(turnedFile(), 'utf8')) as Record<string, Record<string, SymptomId>>) : {}
  } catch {
    return {}
  }
}

/** The packages turned back on for the connected TV, and what for. */
export function turnedOn(): Record<string, SymptomId> {
  const k = tvKey()
  const mine = k ? allTurned()[k] ?? {} : {}
  return Object.fromEntries(Object.entries(mine).filter(([p, s]) => T.PACKAGE_RE.test(p) && isSymptom(s)))
}

/** Remembers `pkgs` as turned back on for `symptom` on the connected TV, or forgets them with null. */
export function rememberTurnedOn(pkgs: string[], symptom: SymptomId | null): void {
  const k = tvKey()
  if (!k || !pkgs.length) return
  const all = allTurned()
  const mine = { ...all[k] }
  if (!symptom && !pkgs.some((p) => p in mine)) return
  for (const p of pkgs) {
    if (symptom) mine[p] = symptom
    else delete mine[p]
  }
  mkdirSync(paths.data, { recursive: true })
  writeFileSync(turnedFile(), JSON.stringify({ ...all, [k]: mine }, null, 2))
}
