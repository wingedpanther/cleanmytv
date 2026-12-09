// TV settings outside the launcher: ad-blocking Private DNS, matching the video's frame rate, animation speed,
// storage, the remote, and a screenshot of the TV.
import { Socket } from 'node:net'
import { connect as tlsConnect } from 'node:tls'
import * as T from './tv'
import type { ApplyResult, SystemState, TvHealth } from '@shared/api'
import { t, UiError } from './i18n'

const TASK = 'system'
/** Android 12 brought match_content_frame_rate. */
const FRAME_RATE_SDK = 31

export async function state(): Promise<SystemState> {
  const get = async (ns: string, key: string): Promise<string> => (await T.tv().shell(`settings get ${ns} ${key}`)).trim()
  const sdk = T.getStatus().probe?.sdk ?? 0
  return {
    sdk,
    privateDnsMode: await get('global', 'private_dns_mode'),
    privateDnsHost: await get('global', 'private_dns_specifier'),
    animationScale: await get('global', 'window_animation_scale'),
    matchFrameRate: sdk >= FRAME_RATE_SDK ? await get('secure', 'match_content_frame_rate') : '',
    storage: await T.storage(TASK)
  }
}

// One command for the lot. Thermal zones are what most TVs expose to the shell; Android 10 and later also
// list their sensors in thermalservice, which is all some TVs give.
const HEALTH = [
  'grep -E "^(MemTotal|MemAvailable):" /proc/meminfo',
  'cat /proc/uptime',
  'for z in /sys/class/thermal/thermal_zone*; do echo "zone $(cat $z/type 2>/dev/null) $(cat $z/temp 2>/dev/null)"; done',
  'dumpsys thermalservice 2>/dev/null | grep "Temperature{"',
  'echo "chip $(getprop ro.board.platform) $(getprop ro.hardware)"',
  'echo "cores $(grep -c ^processor /proc/cpuinfo)"'
].join('; ')

// Battery sensors (thermalservice type 2) and anything outside this range aren't the chip.
const PLAUSIBLE = (c: number): boolean => c > 5 && c < 130

export function parseHealth(out: string): TvHealth {
  const num = (re: RegExp): number => Number(re.exec(out)?.[1] ?? 0) || 0
  const temps: number[] = []
  for (const m of out.matchAll(/^zone (\S*) (-?\d+(?:\.\d+)?)\s*$/gm)) {
    if (/batt|charger|usb|pmic/i.test(m[1])) continue
    const v = Number(m[2])
    // Most kernels report millidegrees, a few whole degrees.
    temps.push(Math.abs(v) >= 1000 ? v / 1000 : v)
  }
  for (const m of out.matchAll(/Temperature\{mValue=(-?[\d.]+), mType=(\d+)/g)) if (m[2] !== '2') temps.push(Number(m[1]))
  const hot = temps.filter(PLAUSIBLE)
  const chip = /^chip (\S*) ?(\S*)/m.exec(out)
  return {
    memTotalMb: Math.round(num(/MemTotal:\s+(\d+)/) / 1024),
    memFreeMb: Math.round(num(/MemAvailable:\s+(\d+)/) / 1024),
    uptimeS: Math.round(num(/^(\d+(?:\.\d+)?) \d/m)),
    tempC: hot.length ? Math.round(Math.max(...hot)) : null,
    chip: chip?.[1] || chip?.[2] || '',
    cores: num(/^cores (\d+)/m)
  }
}

export async function health(): Promise<TvHealth> {
  return parseHealth(await T.tv().shell(HEALTH))
}

/** Clears every app's cache and says how much space that gave back. */
export async function clearCaches(): Promise<ApplyResult> {
  const before = await T.storage(TASK)
  await T.trimCaches(TASK)
  const after = await T.storage(TASK)
  if (!before || !after) return { ok: true, summary: t("Cleared every app's cache."), warnings: [] }
  const mb = (kb: number): number => Math.round(kb / 1024)
  const freed = mb(Math.max(0, after.freeKb - before.freeKb))
  return {
    ok: true,
    summary: freed
      ? t("Cleared every app's cache: {freed} MB back, {free} MB free now. Apps rebuild some of it as you use them.", { freed, free: mb(after.freeKb) })
      : t("Cleared every app's cache: {freed} MB back, {free} MB free now.", { freed, free: mb(after.freeKb) }),
    warnings: []
  }
}

/**
 * Whether [host] speaks DNS-over-TLS on 853, asked from this computer, which is on the TV's network. A name
 * that doesn't answer there leaves the TV with no DNS at all: every app says "No internet" (D-small).
 */
export function answersDot(host: string, timeoutMs = 6000): Promise<boolean> {
  return new Promise((resolve) => {
    const s = tlsConnect({ host, port: 853, servername: host, timeout: timeoutMs }, () => { s.destroy(); resolve(true) })
    s.on('error', () => resolve(false))
    s.on('timeout', () => { s.destroy(); resolve(false) })
  })
}

export async function privateDns(host: string | null, anyway = false, check: (host: string) => Promise<boolean> = answersDot): Promise<ApplyResult> {
  if (!host) {
    await T.sh(TASK, 'settings put global private_dns_mode opportunistic')
    return { ok: true, summary: t('Private DNS is back to automatic.'), warnings: [] }
  }
  T.q(host)
  // Android's Private DNS speaks DNS-over-TLS to a host name with a certificate; an address like AdGuard Home's 192.168.1.2 can't go here.
  if (/^[\d.:]+$/.test(host.replace(/^\w+:\/\//, ''))) throw new UiError('Private DNS needs a host name, not an IP address. To use {host}, set it as the DNS server on your router.', { host })
  if (!/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(host)) throw new UiError('not a DNS host name: {host}', { host })
  if ((T.getStatus().probe?.sdk ?? 0) < 28) throw new UiError('Private DNS needs Android 9 or newer.')
  // The computer's network can block 853 where the TV's doesn't, so this asks rather than refuses.
  if (!anyway && !(await check(host))) {
    return { ok: false, summary: t("{host} didn't answer on port 853 from this computer. Private DNS uses that port, so if the TV can't reach it either, every app loses its internet. Check the name, or set it anyway.", { host }), warnings: [], dnsUnanswered: host }
  }
  await T.sh(TASK, `settings put global private_dns_specifier ${host}`)
  await T.sh(TASK, 'settings put global private_dns_mode hostname')
  return {
    ok: true,
    summary: t("Every app's DNS now goes to {host}.", { host }),
    warnings: [t('If an app stops playing or the TV says "No internet", switch Private DNS off here.')]
  }
}

/** Google TV's Ambient screensaver (Google Photos, art, the weather), and the backdrop app it draws with. */
export const AMBIENT = ['com.google.android.apps.tv.dreamx', 'com.google.android.backdrop'] as const

/**
 * Brings back Google's screensaver (#57): switches its two apps back on, and makes it the screensaver again.
 * Clean up's check then leaves them alone, because the screensaver in use is never "came back on".
 */
export async function fixScreensaver(): Promise<ApplyResult> {
  const { installed, disabled } = await T.packageSets()
  const have = AMBIENT.filter((p) => installed.has(p))
  if (!have.length) return { ok: false, summary: t("This TV doesn't have Google's screensaver apps, so there's nothing to bring back."), warnings: [] }
  const warnings: string[] = []
  let on = 0
  let failed = 0
  for (const p of have.filter((p) => disabled.has(p))) {
    const out = await T.sh(TASK, `pm enable ${p}`)
    if (/enabled/.test(out)) on++
    else { failed++; warnings.push(`${p}: ${out.trim() || t('no answer')}`) }
  }
  // The real component from the TV, not a guess: dreamx's first, then the older backdrop app's.
  const dreams = (await T.sh(TASK, 'cmd package query-services --brief -a android.service.dreams.DreamService'))
    .split('\n').map((l) => l.trim()).filter((l) => /^[\w.]+\/[\w.$]+$/.test(l))
  const pick = have.map((p) => dreams.find((d) => d.startsWith(p + '/'))).find(Boolean)
  if (!pick) {
    warnings.push(t("Couldn't find Google's screensaver among the TV's screensavers. Pick it in the TV's Settings → System → Ambient mode."))
  } else {
    T.q(pick)
    await T.sh(TASK, `settings put secure screensaver_components ${pick}`)
    await T.sh(TASK, 'settings put secure screensaver_enabled 1')
  }
  warnings.push(t("Choose your albums in the TV's Settings → System → Ambient mode, or in the Google Home app → your TV → Ambient mode. On a Chromecast with Google TV the Photos choice can reset after a restart while CleanMyTV Home is Home; pick the albums again if it does."))
  return {
    ok: !!pick && failed === 0,
    summary: on
      ? pick
        ? t("Google's screensaver is back: {n} {n|app|apps} switched on again, and it is the screensaver now.", { n: on })
        : t("Google's screensaver is back: {n} {n|app|apps} switched on again.", { n: on })
      : pick
        ? t("Google's screensaver is back, and it is the screensaver now.")
        : t("Google's screensaver is back."),
    warnings
  }
}

export async function animationScale(scale: number): Promise<ApplyResult> {
  if (![0, 0.5, 1].includes(scale)) throw new Error('scale must be 0, 0.5 or 1')
  for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) {
    await T.sh(TASK, `settings put global ${k} ${scale}`)
  }
  return { ok: true, summary: scale === 0 ? t('System animations are off.') : t('System animations run at {scale}x.', { scale }), warnings: [] }
}

/**
 * Match content frame rate (Android 12+): the TV changes its refresh rate to the video's. 0 never, 1 only when
 * the display can switch without going blank (Android's default), 2 always, even if the screen blanks for a moment.
 */
export async function matchFrameRate(mode: number): Promise<ApplyResult> {
  if (![0, 1, 2].includes(mode)) throw new Error('mode must be 0, 1 or 2')
  if ((T.getStatus().probe?.sdk ?? 0) < FRAME_RATE_SDK) throw new UiError('Matching the frame rate needs Android 12 or newer.')
  await T.sh(TASK, `settings put secure match_content_frame_rate ${mode}`)
  return {
    ok: true,
    summary: mode === 0 ? t('The TV keeps its refresh rate for every video.') : mode === 1 ? t("The TV matches a video's frame rate when it can switch without the screen going blank.") : t("The TV always matches a video's frame rate."),
    warnings: []
  }
}

export async function key(code: number): Promise<void> {
  if (!Number.isInteger(code) || code < 0 || code > 400) throw new Error('bad keycode')
  await T.tv().shell(`input keyevent ${code}`)
}

/** The last snapshot taken, so Save writes what the app showed and nothing the page hands back. */
let lastShot: Buffer | null = null

export async function screenshot(): Promise<string> {
  const f = '/data/local/tmp/cytv-shot.png'
  await T.tv().shell(`screencap -p ${f}`, 30000)
  const png = await T.pullB64(f)
  await T.tv().shell(`rm -f ${f}`)
  if (!png || png.length < 100) throw new UiError('The TV returned an empty screenshot. Live TV, HDMI and some streaming apps block capture: press Home and try again.')
  lastShot = png
  return `data:image/png;base64,${png.toString('base64')}`
}

/** The last snapshot as PNG bytes, or null before the first one (#92). */
export function lastScreenshot(): Buffer | null {
  return lastShot
}

/** A file name like "TV 2026-11-11 10.42.png", in local time. */
export function shotName(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `TV ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.png`
}

export async function reboot(): Promise<void> {
  await T.tv().shell('reboot').catch(() => undefined)
}

/** What a TCP port on [host] does within [ms]: answers, refuses, or stays silent. */
export function knock(host: string, port: number, ms: number): Promise<string> {
  return new Promise((resolve) => {
    const s = new Socket()
    const done = (r: string): void => { s.destroy(); resolve(r) }
    s.setTimeout(ms)
    s.once('connect', () => done('open'))
    s.once('timeout', () => done('silent'))
    // Any other error comes back as its code, for the message.
    s.once('error', (e: NodeJS.ErrnoException) => done(e.code === 'ECONNREFUSED' ? 'refused' : e.code ?? e.message))
    s.connect(port, host)
  })
}

/**
 * Upstream tools/adb-closed.py: refused or silent means closed. Silence is also what a TV that is off gives, so
 * then the ports a TV keeps open for Cast (8009) and its remote app (6466) are tried: any answer, even a refusal,
 * means the TV is there and 5555 is closed; none means it looks off (D19).
 */
export async function adbClosed(host: string, probe = knock): Promise<{ closed: boolean; message: string }> {
  const adb = await probe(host, 5555, 3000)
  if (adb === 'open') return { closed: false, message: t('{host}:5555 is still open: network debugging is on. On the TV, switch USB debugging and Network/ADB debugging off, reboot, and check again.', { host }) }
  if (adb === 'refused') return { closed: true, message: t('{host}:5555 is closed: the TV refused the connection.', { host }) }
  if (adb !== 'silent') return { closed: false, message: t('Could not check {host}:5555 ({error}). Is the TV on and on this network?', { host, error: adb }) }
  const others = await Promise.all([probe(host, 8009, 2000), probe(host, 6466, 2000)])
  if (others.some((r) => r === 'open' || r === 'refused')) return { closed: true, message: t('{host}:5555 did not answer in 3 s: closed, unless the TV is off or at another address.', { host }) }
  return { closed: false, message: t("{host} didn't answer at all: the TV looks off, or at another address. Turn it on and check again.", { host }) }
}
