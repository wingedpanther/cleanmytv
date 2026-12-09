// Downloads into the app's own folder on request: Google's platform-tools for the one-time Wireless
// debugging pairing, and (for scripts/build-home.ts) a JDK 17 and the Android SDK. Nothing is
// installed system-wide.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream, existsSync, lstatSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, readFileSync, chmodSync, symlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { inflateRawSync } from 'node:zlib'
import { paths } from './paths'
import { knock } from './scan'
import { log, progress } from './log'
import { englishOf, t, UiError } from './i18n'
import type { ApplyResult, ToolId } from '@shared/api'

const win = process.platform === 'win32'
const exe = (name: string): string => (win ? `${name}.exe` : name)

export const dirs = {
  get jdk(): string { return join(paths.tools, 'jdk') },
  get sdk(): string { return join(paths.tools, 'android-sdk') },
  get platformTools(): string { return join(paths.tools, 'platform-tools') },
  get gradleHome(): string { return join(paths.tools, 'gradle') }
}

/** JAVA_HOME of the downloaded JDK: the folder holding bin/java, found up to three levels down. */
export function javaHome(): string | null {
  const root = dirs.jdk
  if (!existsSync(root)) return null
  const walk = (dir: string, depth: number): string | null => {
    if (existsSync(join(dir, 'bin', exe('java')))) return dir
    if (depth === 0) return null
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      try { if (statSync(p).isDirectory()) { const hit = walk(p, depth - 1); if (hit) return hit } } catch { /* unreadable */ }
    }
    return null
  }
  return walk(root, 3)
}

export const sdkReady = (): boolean => existsSync(join(dirs.sdk, 'platforms', 'android-34')) && existsSync(join(dirs.sdk, 'build-tools', '34.0.0'))
/** Ready only when it is the pinned commit; a source folder from an older or unpinned download is fetched again. */
export const adbPath = (): string => join(dirs.platformTools, exe('adb'))
export const platformToolsReady = (): boolean => existsSync(adbPath())

/** [timeoutMs]: the tool is stopped and the call fails after that long (D10); without it, it may run as long as it needs. */
export function run(task: string, cmd: string, args: string[], opts: { cwd?: string; env?: NodeJS.ProcessEnv; input?: string; quiet?: boolean; redact?: string[]; timeoutMs?: number } = {}): Promise<{ code: number; out: string }> {
  return new Promise((resolve, reject) => {
    const hide = (s: string): string => (opts.redact ?? []).reduce((t, secret) => t.split(secret).join('••••••'), s)
    if (!opts.quiet) log(task, 'cmd', hide([cmd, ...args].join(' ')))
    // .bat files need cmd.exe on Windows, which takes one command line: quote anything with spaces
    // (C:\Users\Jane Doe\...) or the separators cmd.exe splits on. Nothing user-typed gets here.
    const bat = win && /\.(bat|cmd)$/i.test(cmd)
    const quote = (a: string): string => (/[\s;,&()^=]/.test(a) ? `"${a}"` : a)
    const child = bat
      ? spawn(quote(cmd), args.map(quote), { cwd: opts.cwd, env: { ...process.env, ...opts.env }, shell: true, windowsHide: true })
      : spawn(cmd, args, { cwd: opts.cwd, env: { ...process.env, ...opts.env }, windowsHide: true })
    let out = ''
    const onData = (b: Buffer): void => {
      const s = b.toString()
      out += s
      if (!opts.quiet) for (const line of s.split(/\r?\n/)) if (line.trim()) log(task, 'info', hide(line))
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    const timer = opts.timeoutMs
      ? setTimeout(() => {
          child.kill('SIGKILL')
          reject(new UiError('"{command}" did not finish within {s} s.', { command: hide([basename(cmd), ...args].join(' ')).slice(0, 60), s: Math.round((opts.timeoutMs ?? 0) / 1000) }))
        }, opts.timeoutMs)
      : null
    child.on('error', (e) => { if (timer) clearTimeout(timer); reject(e) })
    child.on('close', (code) => { if (timer) clearTimeout(timer); resolve({ code: code ?? 1, out }) })
    // A tool that exits before reading its input makes the write fail with EPIPE; its output says why.
    child.stdin.on('error', () => {})
    if (opts.input !== undefined) { child.stdin.write(opts.input); child.stdin.end() }
  })
}

async function download(tool: ToolId, url: string, file: string): Promise<void> {
  mkdirSync(join(file, '..'), { recursive: true })
  log('download', 'cmd', `download ${url}`)
  // A download that stops sending for a minute is given up on, instead of waiting forever (D10).
  const stalled = new AbortController()
  let quiet = setTimeout(() => stalled.abort(), 60_000)
  const res = await fetch(url, { redirect: 'follow', signal: stalled.signal }).catch((e) => {
    clearTimeout(quiet)
    throw stalled.signal.aborted ? new UiError('download failed: {status} ({url})', { status: 'no data for 60 s', url }) : e
  })
  // Redirects are followed (Adoptium and GitHub use them), but never down to plain HTTP.
  if (!res.url.startsWith('https://')) throw new UiError('refusing a download that was redirected away from HTTPS ({url})', { url: res.url })
  if (!res.ok || !res.body) throw new UiError('download failed: {status} ({url})', { status: `${res.status} ${res.statusText}`, url })
  const total = Number(res.headers.get('content-length')) || 0
  let received = 0
  let last = 0
  const body = Readable.fromWeb(res.body as never)
  body.on('data', (c: Buffer) => {
    clearTimeout(quiet)
    quiet = setTimeout(() => stalled.abort(), 60_000)
    received += c.length
    if (Date.now() - last > 150) { last = Date.now(); progress({ tool, received, total, phase: 'download' }) }
  })
  try {
    await pipeline(body, createWriteStream(file))
  } catch (e) {
    throw stalled.signal.aborted ? new UiError('download failed: {status} ({url})', { status: 'no data for 60 s', url }) : e
  } finally {
    clearTimeout(quiet)
  }
  progress({ tool, received, total, phase: 'download' })
}

/**
 * Unpacks a .zip archive in pure Node when the system `unzip` command is not installed on Linux.
 * Preserves Unix file permissions and relative symlinks inside `into`, and refuses path traversal.
 */
export function unzipFile(archive: string, into: string): void {
  const zip = readFileSync(archive)
  const root = resolve(into)
  const from = Math.max(0, zip.length - 65557)
  let eocd = -1
  for (let i = zip.length - 22; i >= from; i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error(`not a zip archive: ${archive}`)
  const count = zip.readUInt16LE(eocd + 10)
  let p = zip.readUInt32LE(eocd + 16)
  for (let n = 0; n < count && p + 46 <= zip.length; n++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error(`corrupt central directory in ${archive}`)
    const versionMadeBy = zip.readUInt16LE(p + 4)
    const method = zip.readUInt16LE(p + 10)
    const csize = zip.readUInt32LE(p + 20)
    const nameLen = zip.readUInt16LE(p + 28)
    const extraLen = zip.readUInt16LE(p + 30)
    const commentLen = zip.readUInt16LE(p + 32)
    const extAttr = zip.readUInt32LE(p + 38)
    const local = zip.readUInt32LE(p + 42)
    const rawName = zip.toString('utf8', p + 46, p + 46 + nameLen)
    p += 46 + nameLen + extraLen + commentLen

    const dest = resolve(root, rawName)
    if (dest !== root && !dest.startsWith(root + sep)) throw new Error(`unsafe path in zip: ${rawName}`)
    if (zip.readUInt32LE(local) !== 0x04034b50) throw new Error(`corrupt local header in ${archive}`)
    const dataStart = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const unixMode = (versionMadeBy >> 8) === 3 ? (extAttr >>> 16) & 0xffff : 0
    const fileType = unixMode & 0o170000

    if (rawName.endsWith('/') || fileType === 0o040000) {
      mkdirSync(dest, { recursive: true })
      continue
    }
    const compressed = zip.subarray(dataStart, dataStart + csize)
    const content = method === 0 ? Buffer.from(compressed) : method === 8 ? inflateRawSync(compressed) : null
    if (!content) throw new Error(`unsupported zip compression method ${method} in ${rawName}`)
    mkdirSync(dirname(dest), { recursive: true })
    if (fileType === 0o120000) {
      const target = content.toString('utf8')
      const resolvedTarget = resolve(dirname(dest), target)
      if (resolvedTarget !== root && !resolvedTarget.startsWith(root + sep)) throw new Error(`unsafe symlink in zip: ${rawName}`)
      rmSync(dest, { force: true })
      symlinkSync(target, dest)
    } else {
      const perm = (unixMode & 0o777) || 0o644
      writeFileSync(dest, content, { mode: perm })
      if (!win && (unixMode & 0o777)) chmodSync(dest, unixMode & 0o777)
    }
  }
}

/**
 * bsdtar (macOS, Windows 10 and later) reads .zip and .tar.gz; GNU tar on Linux reads only tar, so
 * zips go to unzip there (with a pure-Node fallback if `unzip` is not installed).
 */
async function extract(tool: ToolId, archive: string, into: string): Promise<void> {
  progress({ tool, received: 0, total: 0, phase: 'extract' })
  mkdirSync(into, { recursive: true })
  // Windows' own bsdtar, not a GNU tar from Git that reads "C:" as a remote host.
  const tar = win ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar'
  if (process.platform === 'linux' && archive.endsWith('.zip')) {
    try {
      const r = await run('download', 'unzip', ['-q', '-o', archive, '-d', into], { quiet: true })
      if (r.code !== 0) throw new UiError('could not unpack {file}: {output}', { file: archive, output: r.out.trim() })
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') unzipFile(archive, into)
      else throw e
    }
  } else {
    const r = await run('download', tar, ['-xf', archive, '-C', into], { quiet: true })
    if (r.code !== 0) throw new UiError('could not unpack {file}: {output}', { file: archive, output: r.out.trim() })
  }
  rmSync(archive, { force: true })
}

function osArch(): { adoptOs: string; arch: string; googleOs: string; ptOs: string } {
  const arch = process.arch === 'arm64' ? 'aarch64' : 'x64'
  if (process.platform === 'darwin') return { adoptOs: 'mac', arch, googleOs: 'mac', ptOs: 'darwin' }
  if (win) return { adoptOs: 'windows', arch, googleOs: 'win', ptOs: 'windows' }
  return { adoptOs: 'linux', arch, googleOs: 'linux', ptOs: 'linux' }
}

async function getJdk(): Promise<void> {
  const { adoptOs, arch } = osArch()
  rmSync(dirs.jdk, { recursive: true, force: true })
  const archive = join(paths.tools, `jdk.${win ? 'zip' : 'tar.gz'}`)
  await download('jdk', `https://api.adoptium.net/v3/binary/latest/17/ga/${adoptOs}/${arch}/jdk/hotspot/normal/eclipse`, archive)
  await extract('jdk', archive, dirs.jdk)
  if (!javaHome()) throw new Error('the JDK download did not contain bin/java')
}

async function getSdk(): Promise<void> {
  const home = javaHome()
  if (!home) throw new Error('Download the JDK first: the Android SDK manager runs on Java.')
  const { googleOs } = osArch()
  const tools = join(dirs.sdk, 'cmdline-tools')
  const sdkmanager = join(tools, 'latest', 'bin', win ? 'sdkmanager.bat' : 'sdkmanager')
  if (!existsSync(sdkmanager)) {
    // The archive name carries a build number, so read the current one from Google's repository index.
    const index = await fetch('https://dl.google.com/android/repository/repository2-3.xml')
    if (!index.ok || !index.url.startsWith('https://')) throw new Error(`could not read Google's SDK index (${index.status})`)
    const xml = await index.text()
    const names = [...xml.matchAll(new RegExp(`commandlinetools-${googleOs}-(\\d+)_latest\\.zip`, 'g'))]
    if (!names.length) throw new Error("could not find the Android command-line tools in Google's index")
    const best = names.sort((a, b) => Number(b[1]) - Number(a[1]))[0][0]
    const archive = join(paths.tools, best)
    await download('sdk', `https://dl.google.com/android/repository/${best}`, archive)
    const tmp = join(dirs.sdk, 'tmp-cmdline')
    rmSync(tmp, { recursive: true, force: true })
    await extract('sdk', archive, tmp)
    mkdirSync(tools, { recursive: true })
    rmSync(join(tools, 'latest'), { recursive: true, force: true })
    renameSync(join(tmp, 'cmdline-tools'), join(tools, 'latest'))
    rmSync(tmp, { recursive: true, force: true })
    if (!win) chmodSync(sdkmanager, 0o755)
  }
  progress({ tool: 'sdk', received: 0, total: 0, phase: 'install', message: 'Installing Android platform 34 and build tools' })
  const env = { JAVA_HOME: home }
  const sdkRoot = `--sdk_root=${dirs.sdk}`
  await run('download', sdkmanager, ['--licenses', sdkRoot], { env, input: 'y\n'.repeat(20), quiet: true })
  const r = await run('download', sdkmanager, ['--install', 'platforms;android-34', 'build-tools;34.0.0', sdkRoot], { env, input: 'y\n'.repeat(5) })
  if (r.code !== 0 || !sdkReady()) throw new Error('the Android SDK manager did not finish; see the log.')
}

/**
 * Content hash of directories, independent of archive format: sha256 over "path\0sha256(file)\n" for
 * every file, sorted by path; symlinks are refused. Same as scripts/tree-hash.mjs.
 */
export function treeHash(root: string, subdirs: string[]): string {
  const lines: string[] = []
  const walk = (rel: string): void => {
    const abs = join(root, rel)
    const st = lstatSync(abs)
    if (st.isSymbolicLink()) throw new Error(`symlink in pinned tree: ${rel}`)
    if (st.isDirectory()) { for (const n of readdirSync(abs).sort()) walk(rel ? `${rel}/${n}` : n); return }
    if (st.isFile()) lines.push(`${rel}\0${createHash('sha256').update(readFileSync(abs)).digest('hex')}\n`)
  }
  for (const d of subdirs) walk(d)
  lines.sort()
  return createHash('sha256').update(lines.join('')).digest('hex')
}

/**
 * One release of Google's platform-tools, not "latest": its SHA-256 is checked before anything in it runs
 * (D13). The SHA-1s match Google's own repository2-3.xml for r37.0.3, the stable channel on 9 Dec 2026.
 */
export const PLATFORM_TOOLS = {
  version: '37.0.3',
  sha256: {
    darwin: 'df21339b9371fef9b19264404338dc686f59a88a1dce634b963da344909001d6',
    linux: '214548146cadb2ca3508143d8a1d4be4c59de5bb837253e3ede89ed74cf450d1',
    win: '89d108360a3bf2924d3bea837239edaccc22fd6ff5befd3787c4348a9fe4f09d'
  }
} as const

/** Throws, and deletes [file], unless its SHA-256 is [expected]. */
export function checkSha256(file: string, expected: string): void {
  const got = createHash('sha256').update(readFileSync(file)).digest('hex')
  if (got === expected) return
  rmSync(file, { force: true })
  throw new UiError("The download didn't match the copy CleanMyTV expects, so it wasn't used. Try again; if it keeps happening, something on the network is changing it.")
}

async function getPlatformTools(): Promise<void> {
  const { ptOs } = osArch()
  const os = ptOs === 'windows' ? 'win' : (ptOs as 'darwin' | 'linux')
  const archive = join(paths.tools, 'platform-tools.zip')
  await download('platform-tools', `https://dl.google.com/android/repository/platform-tools_r${PLATFORM_TOOLS.version}-${os}.zip`, archive)
  checkSha256(archive, PLATFORM_TOOLS.sha256[os])
  // Unpacked on its own, then moved: the archive cannot write over the JDK, SDK or source next to it.
  const tmp = join(paths.tools, 'tmp-platform-tools')
  rmSync(tmp, { recursive: true, force: true })
  await extract('platform-tools', archive, tmp)
  rmSync(dirs.platformTools, { recursive: true, force: true })
  renameSync(join(tmp, 'platform-tools'), dirs.platformTools)
  rmSync(tmp, { recursive: true, force: true })
  if (!win && existsSync(adbPath())) chmodSync(adbPath(), 0o755)
  if (!platformToolsReady()) throw new UiError('the platform-tools download did not contain adb')
}

export async function get(tool: ToolId): Promise<ApplyResult> {
  const getters: Record<ToolId, () => Promise<void>> = { jdk: getJdk, sdk: getSdk, 'platform-tools': getPlatformTools }
  if (!Object.hasOwn(getters, tool)) return { ok: false, summary: `unknown download: ${String(tool)}`, warnings: [] }
  mkdirSync(paths.tools, { recursive: true })
  try {
    await getters[tool]()
    progress({ tool, received: 1, total: 1, phase: 'done' })
    const what = { jdk: 'Java 17', sdk: 'Android SDK', 'platform-tools': 'Google platform-tools' }[tool]
    log('download', 'ok', `${what} is ready.`)
    return { ok: true, summary: t('{tool} is ready.', { tool: what }), warnings: [] }
  } catch (e) {
    const message = (e as Error).message
    progress({ tool, received: 0, total: 0, phase: 'error', message })
    log('download', 'error', englishOf(e))
    return { ok: false, summary: message, warnings: [] }
  }
}

/** The signing key that ships in resources/signing, so every build of CleanMyTV Home installs over the others. */
export const KEYSTORE = { password: 'cleanyourtv', alias: 'cleanyourtv' }

// ---- Wireless debugging pairing -------------------------------------------------------------------

/**
 * Pair with Google's adb, connect, and switch the TV to classic network ADB on 5555 (upstream
 * TROUBLESHOOTING: Google TVs whose USB debugging never opens 5555). Port 5555 lasts until reboot.
 */
/**
 * adb only says "protocol fault" when it can't reach the TV, so after a failed pairing the ports say why.
 * Only afterwards: a stray connection to the pairing port can close the pairing window.
 */
export async function whyPairFailed(host: string, pairPort: number, connectPort: number, knockAt: typeof knock = knock): Promise<string> {
  const pairing = await knockAt(host, pairPort, 2000)
  if (pairing === 'open') return t('The TV turned the pairing down. Check the 6-digit code, which changes each time the pairing window opens.')
  // The connect port, Cast and the remote service answer on any Google or Android TV that is on.
  const others = await Promise.all([connectPort, 8009, 6466].map((p) => knockAt(host, p, 2000)))
  if (pairing === 'refused' && others.every((k) => k === 'refused')) {
    return t("Something at {host} turns every connection away, even the TV's Cast service, so another device may have the same address. Check the IP address on the TV's network screen, or give the TV a fixed IP in its network settings.", { host })
  }
  if (pairing === 'silent' && others.every((k) => k === 'silent')) {
    return t('Nothing answers at {host}. Check that the TV is on and on the same network as this computer.', { host })
  }
  return t("The TV isn't accepting pairing on port {port}. The pairing window probably closed: open Pair device with pairing code again, keep it on screen, and use the new code and port.", { port: pairPort })
}

export async function pair(typed: string, pairPort: number, code: string, connectPort: number, knockAt: typeof knock = knock): Promise<ApplyResult> {
  const port = (p: unknown): boolean => Number.isInteger(p) && (p as number) >= 1 && (p as number) <= 65535
  // The TV's Wireless debugging screen shows "192.168.1.23:37123", and that often gets pasted whole into the
  // TV address box. The address is the part before the colon; the connect port has its own box.
  const host = typed.trim().replace(/:\d*$/, '')
  if (!/^[A-Za-z0-9.-]+$/.test(host) || !/^\d{6}$/.test(code) || !port(pairPort) || !port(connectPort)) {
    return { ok: false, summary: t('Enter the IP address, both ports and the 6-digit code shown on the TV.'), warnings: [] }
  }
  if (!platformToolsReady()) {
    const got = await get('platform-tools')
    if (!got.ok) return got
  }
  const adb = adbPath()
  // The code goes in on stdin (adb asks for it when it is left off), so it never shows in the process
  // list; older adb that only reads it from the command line gets it there, kept out of the log.
  const attempt = async (): Promise<Awaited<ReturnType<typeof run>>> => {
    const first = await run('pair', adb, ['pair', `${host}:${pairPort}`], { input: code + '\n', redact: [code], timeoutMs: 30_000 })
    if (/Successfully paired/i.test(first.out) || !/pairing code/i.test(first.out)) return first
    return run('pair', adb, ['pair', `${host}:${pairPort}`, code], { redact: [code], timeoutMs: 30_000 })
  }
  let p = await attempt()
  // An adb server that has been running a long time, often someone else's, can fail every pairing like
  // this until it restarts. The code stays valid after this failure.
  if (/protocol fault/i.test(p.out)) {
    await run('pair', adb, ['kill-server'], { quiet: true })
    p = await attempt()
  }
  if (!/Successfully paired/i.test(p.out)) return { ok: false, summary: await whyPairFailed(host, pairPort, connectPort, knockAt), warnings: [p.out.trim()] }
  const target = `${host}:${connectPort}`
  const c = await run('pair', adb, ['connect', target], { timeoutMs: 30_000 })
  if (!/connected to/i.test(c.out)) return { ok: false, summary: t('Paired, but could not connect to {target}. Use the port shown under Wireless debugging (not the pairing port).', { target }), warnings: [c.out.trim()] }
  const tcp = await run('pair', adb, ['-s', target, 'tcpip', '5555'], { timeoutMs: 30_000 })
  await new Promise((r) => setTimeout(r, 3000))
  await run('pair', adb, ['disconnect'], { quiet: true })
  await run('pair', adb, ['kill-server'], { quiet: true })
  if (!/restarting|5555/i.test(tcp.out)) return { ok: false, summary: t('Connected, but the TV did not open port 5555.'), warnings: [tcp.out.trim()] }
  return { ok: true, summary: t('Port 5555 is open until the TV reboots. Connecting now.'), warnings: [] }
}
