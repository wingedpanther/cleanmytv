// The contract between the main process (talks to the TV) and the renderer (the UI).
// Every call goes through window.cytv, which the preload script builds from this interface.
import type { GridBlock } from './grid'
import type { Lang } from './i18n'
import type { SymptomId } from './symptoms'
import type { DesignDocument } from './design/schema'

export type { SymptomId } from './symptoms'

export type PackageState = 'enabled' | 'disabled' | 'absent'

/** One of the TV's inputs, by its TvInputManager id. */
export interface TvInput {
  id: string
  name: string
}

export interface Probe {
  host: string
  model: string
  device: string
  product: string
  manufacturer: string
  /** Android version, e.g. "11". */
  release: string
  sdk: number
  build: string
  /** "0" means port 5555 accepts any device on the network without the Allow prompt. */
  adbSecure: string
  /** A short hash of the TV's serial number, to tell two TVs of the same model apart. Never the serial itself. */
  id?: string
}

export type ConnState = 'idle' | 'connecting' | 'waiting-auth' | 'connected' | 'error'

export interface ConnStatus {
  state: ConnState
  host?: string
  /** Plain-language reason when state is error. */
  error?: string
  /** The port answered but asked for TLS: Wireless debugging needs a one-time pairing. */
  needsPairing?: boolean
  /** The TV refused the port: network debugging is off. */
  refused?: boolean
  /** Pair with a code may help: debugging refused, or the port typed in is a pairing port. */
  offerPairing?: boolean
  /**
   * Set by reconnect: the saved TV is not (or no longer) at the saved address. The user picks it from a
   * scan; the app never handshakes with scanned devices on its own.
   */
  moved?: boolean
  probe?: Probe
}

export interface ScanHit {
  host: string
}

/** A TV that advertised itself on the network. Finding one never logs in to it. */
export interface FoundTv {
  host: string
  /** The TV's own name, when it advertises one. */
  name: string
  /** Port 5555 is open: no pairing needed. */
  ready: boolean
  /** Wireless debugging's connect port, when it is on. */
  connectPort?: number
  /** Only while the TV's pairing screen is open. */
  pairPort?: number
}

export type CheckStatus = 'ok' | 'missing' | 'warn' | 'optional' | 'checking'

export interface CheckItem {
  id: 'network' | 'tv' | 'auth' | 'apk' | 'jdk' | 'sdk' | 'source' | 'platform-tools'
  label: string
  status: CheckStatus
  detail: string
  /** A download the app can do for the user, by ToolId. */
  download?: ToolId
}

/** One thing the check-up after Clean up looks at on the TV. */
export type CheckupId = 'keyboard' | 'home' | 'voice' | 'screensaver' | 'hdmi_wake'

export interface CheckupItem {
  id: CheckupId
  label: string
  ok: boolean
  /** What's wrong, or what's fine, in a sentence. */
  detail: string
  /** The button that puts it right, when the app can. */
  fix?: string
}

export type ToolId = 'jdk' | 'sdk' | 'platform-tools'

export interface DebloatListSummary {
  /** Folder name in upstream examples/, or "custom". */
  id: string
  /** First header line of the list, without the leading "# ". */
  title: string
  /** Higher is a better match for the connected TV; 0 = no match. */
  score: number
  /** The list applied last on the connected TV, which Clean up opens on. */
  applied?: boolean
}

export interface DebloatEntry {
  pkg: string
  /** The list's inline comment for this package. */
  note: string
  /** In the list as an active line (true) or commented out by the author (false). */
  suggested: boolean
  /** Live state on the TV; absent when the package is not installed. */
  state: PackageState
  /** State in the recovery record, when one exists for this TV and list. */
  recorded?: PackageState
  /** How many of the upstream lists disable this package. */
  common: number
  /**
   * Set when switching this package off loses something people use (the phone remote, casting, voice)
   * or the list puts it under "Personal choice"/"Optional": not ticked unless the user ticks it.
   */
  choice?: string
  /** Added by the owner, not from the list. */
  added?: boolean
  /** Turned back on by "Something broke" for this: Clean up leaves it unticked from then on. */
  turnedOn?: SymptomId
  /** An active line of the list this app saved for this TV: Clean up keeps it switched off. */
  saved?: boolean
  /** What switching it off did on someone else's TV, from their report, and the issue on GitHub. */
  warning?: { text: string; issue?: number }
}

export interface DebloatPlan {
  listId: string
  title: string
  header: string[]
  entries: DebloatEntry[]
  /** Recovery record for this TV and list, if one was written earlier. */
  record?: { path: string; created: string }
  /** Package that owns Home right now. */
  homePackage: string | null
  /** A package on the TV, still on, that turns switched-off apps back on at every start (#210). */
  undoer?: string
  /** A launcher on the TV that switches USB debugging off when it starts, like Snowa's Huma launcher (#137). */
  adbOff?: string
}

/** Packages this app switched off on the connected TV with one list that are on again, like after a system update. */
export interface CameBack {
  listId: string
  packages: string[]
}

/** One package "Something broke" offers to turn back on, and why it is linked to the symptom. */
export interface BrokeLink {
  pkg: string
  why: string
  /** The issue on GitHub with the report. */
  issue?: number
}

/** What this app switched off on the TV that is linked to a symptom, in steps, the likeliest first. */
export interface BrokeSteps {
  symptom: SymptomId
  steps: BrokeLink[][]
  /** Said once, for what turning packages on can't fix. */
  hint?: string
}

export interface DebloatApplyRequest {
  listId: string
  /** Packages to disable, from the plan's entries. */
  disable: string[]
  /** Packages to switch back on now (unticked after an earlier run). */
  enable: string[]
  forceHome?: boolean
  forceSetupwraith?: boolean
}

export interface ApplyResult {
  ok: boolean
  /** One line for the user. */
  summary: string
  /** Things that were skipped or need the user's attention. */
  warnings: string[]
  /** The stock launcher couldn't be found: the apps that can be Home, for the owner to pick from. */
  stockChoices?: string[]
  /** Private DNS: the host didn't answer on 853 from the computer, so nothing was set. The owner can set it anyway. */
  dnsUnanswered?: string
}

/** CleanMyTV Home on the TV. */
export interface UpdateInfo {
  current: string
  /** The newest release on GitHub, if the app has heard. */
  latest?: string
  available: boolean
  /** Its release page. */
  url?: string
  /** This copy can download and install it itself (Mac and Windows builds). */
  canInstall?: boolean
  /** This check asked GitHub and got no answer; `latest` is from an earlier check, if any. */
  failed?: boolean
}

export interface BootCheckResult {
  ok: boolean
  /** The app got the TV back after the restart. */
  reconnected: boolean
  summary: string
  /** What to do next when it failed. */
  advice?: string
}

export interface HomeStatus {
  installed: boolean
  versionName?: string
  isHome: boolean
  /** This copy of the desktop app carries it. */
  bundled: boolean
  bundledVersion?: string
  /** The CleanYourTV launcher from CleanMyTV 0.1.x is still on the TV. */
  oldLauncher: boolean
  /** Why CleanMyTV Home can't go on this TV (Android older than 9). */
  unsupported?: string
  /** A Fire TV: Amazon's launcher always opens first, and CleanMyTV Home comes back in front of it. */
  fireTv?: boolean
  /** Google TV's own launcher, when the TV has one. */
  googleLauncher?: string
  /** That launcher is kept on beside CleanMyTV Home (#99, #88). */
  googleKept?: boolean
  /** Another launcher the owner installed is Home, such as Projectivy (#82, #186). */
  otherHome?: string
  /** A launcher on the TV that switches USB debugging off when it starts, like Snowa's Huma launcher (#137). */
  adbOff?: string
  /**
   * Remote buttons that only one app hears on this TV (Guide, TV, Input...), named, when that app is switched
   * off ([off]) or is a launcher CleanMyTV switches off when Home takes over (#161).
   */
  lostButtons?: { pkg: string; buttons: string[]; off: boolean }[]
}

export type HomeLayout = 'shelf' | 'split' | 'rail' | 'bau' | 'glass' | 'teletext' | 'carousel' | 'fan' | 'grid'
export type HomeSection = 'nowplaying' | 'recent' | 'screentime' | 'dock' | 'watchnext' | 'rows' | 'folders' | 'grid'
export type QuickId = 'settings' | 'wifi' | 'inputs' | 'bluetooth' | 'display' | 'apps' | 'sleep' | 'search' | 'music' | 'panel' | 'themes' | 'fireplace' | 'memory' | 'customize' | 'timer' | 'screentime' | 'guest' | 'find' | 'allapps'
/** A saved look for the day and night switch. */
export type LookSlot = 'day' | 'night'
/** A top-bar icon: a quick-settings action, or `app:<package>` for an app shortcut (CleanMyTV Home 1.2.0 and later). */
export type QuickEntry = QuickId | `app:${string}`

/** What a mapped remote button does: a quick-settings action, Home, Back, nothing, or open an app. */
export type ButtonAction = QuickId | 'home' | 'launcher' | 'back' | 'none' | 'app' | 'next_wallpaper' | 'brightness'

export interface HomeButton {
  /** Key code the remote sends, 1 to 65535. Vendor buttons go above Android's own, like TCL's 4001. */
  code: number
  action: ButtonAction
  /** Package to open when action is 'app'. */
  app?: string
  /** A second job for holding the button down (launcher 1.13.4); left out for none. */
  hold?: ButtonAction
  /** Package to open when hold is 'app'. */
  hold_app?: string
  /** Scan code from the remote's driver (launcher 1.13.24). Tells apart buttons that share a key code, like Sony's (#148). */
  scan?: number
}

/** A button the TV received, from the launcher's button finder. */
export interface KeyPress {
  seq: number
  code: number
  /** Left out by launchers before 1.13.24, and when the driver gives none. */
  scan?: number
  name: string
}

/** A named row of apps, or a folder. */
export interface HomeGroup {
  name: string
  apps: string[]
  /** A row that wraps onto more lines like All apps, instead of scrolling sideways (Home 1.13.81). */
  grid?: boolean
}

/** CleanMyTV Home's settings, as its ConfigProvider holds them. Snake case, as on the TV. */
/** One day of Screen time as CleanMyTV Home keeps it. Times in seconds. */
export interface ScreenDay {
  /** YYYY-MM-DD, on the TV's clock. */
  day: string
  /** Seconds each app was in front. */
  apps: Record<string, number>
  /** Seconds the TV had anything in front, hour by hour, 0 to 23. */
  hours: number[]
  /** Per app: times it was on, its longest stretch, and when it last left the front (seconds since 1970). */
  stats: Record<string, { sessions: number; longest: number; last: number }>
}

export interface ScreenTimeData {
  /** False when Home has no usage access, so it can't count. */
  allowed: boolean
  /** The TV's today and the first day Home has anything for, as YYYY-MM-DD. */
  today: string
  first: string
  /** Oldest first, one entry per day from first to today. */
  days: ScreenDay[]
  /** Names Home noted for the inputs it opened, by their tile keys (cmtv_input.…). */
  names: Record<string, string>
}

export interface HomeConfig {
  // Arrangement
  layout: HomeLayout
  /** Top to bottom; a section left out is hidden. */
  sections: HomeSection[]
  /** Percent of the screen left open above the apps (Shelf), 0 to 40. */
  top_space: number
  /** Quick-settings icons and app shortcuts, in order. Up to 6 app shortcuts. */
  quick: QuickEntry[]
  /** The owner's own names for top bar buttons and the All apps title (launcher 1.7.5, #67). Empty keeps the English. */
  names: Partial<Record<QuickId | 'all_apps', string>>
  rows: HomeGroup[]
  folders: HomeGroup[]
  /**
   * Where newly installed apps go (launcher 1.13.5): '' only All apps, 'dock' the dock for a day, else the end
   * of the row with that name. Renaming that row takes it along; removing it sets ''.
   */
  new_apps_to: string
  /** Percent, 60 to 150. */
  dock_scale: number
  /** Row and folder tiles, percent, 60 to 150. */
  tile_scale: number
  /** The remote-button service is on (it only touches buttons in `buttons`). */
  buttons_on: boolean
  buttons: HomeButton[]
  /** The launcher that stays on and keeps opening first; CleanMyTV Home sends its home screen back. Set by the app. */
  stock_redirect: string
  /** After power on, go back to the input that was on when the TV went to sleep (#94). */
  power_on_input: boolean
  /** What power on opens: '' for the input the TV slept on, else one input's id from `tv_inputs`, every time. */
  power_on_target: string
  /** Seconds to wait after the screen comes on before opening it: 0, 3, 5 or 10. */
  power_on_wait: number
  // Look
  /** #RRGGBB, for the focus halo, glow or outline and the music bars. */
  accent: string
  /** lift: the tile floats on a soft shadow (launcher 1.3.0 and newer). */
  focus: 'lift' | 'glow' | 'outline' | 'none'
  /** #RRGGBB behind everything when there's no wallpaper. */
  background: string
  /** Percent of black over the wallpaper, 0 to 80. */
  wallpaper_dim: number
  /** Snow falling over the wallpaper, behind the apps (launcher 1.13.0 and newer). Themes carry it. */
  snow: boolean
  /** Shading over the wallpaper: strength and reach (percent of the screen's height). The top one is the Shelf layout's. */
  /** The on-TV editor (experimental): its Customize icon shows in the top bar only while this is on. */
  edit_on_tv: boolean
  /** What the idle screen shows: the clock in the corner, a big clock, or photos with the clock. */
  idle_style: 'corner' | 'center' | 'photos'
  /** Home's typeface; the clock keeps its own. */
  font: 'default' | 'condensed' | 'serif' | 'casual'
  /** Bing's picture of the day becomes the wallpaper each day. */
  bing_daily: boolean
  /** Where Bing's picture was taken, small in a bottom corner of Home, for pictures the TV fetched itself (launcher 1.13.1). */
  bing_caption: boolean
  /** Each theme on the TV keeps the look changes made on the TV while it's on (launcher 1.11.0). */
  theme_memory: boolean
  /** The TV looks for a newer CleanMyTV Home once a day and offers it (set on the TV). */
  update_check: boolean
  keyboard_guard: boolean
  number_keys: boolean
  home_twice: boolean
  /** The on-TV editor asks for the PIN too. */
  lock_editor: boolean
  /** Minutes a day per package; after them the app needs the PIN. */
  limits: Record<string, number>
  shade_top: number
  shade_top_reach: number
  shade_bottom: number
  shade_bottom_reach: number
  /** The focused app's colour, with follow_colour: strength and reach. */
  wash: number
  wash_reach: number
  // Layout
  /** Apps first in this order; the rest follow alphabetically. */
  order: string[]
  hidden: string[]
  /** Apps left out of Continue watching, from the hold-OK menu on the TV (#171, launcher 1.13.79). */
  watch_skip: string[]
  /** The first visible apps in `order` that sit in the dock, 0 to 8. */
  dock_size: number
  /** Apps per row in the grid, 3 to 8. */
  columns: number
  show_names: boolean
  /** With show_names: only the focused app's name shows. */
  name_focus: boolean
  /** The background takes the focused app's colour. */
  follow_colour: boolean
  /** The focused tile stays put and its row slides under it. */
  pin_focus: boolean
  /** Home opens with the focus on the app usually opened at this hour. Needs usage access, which CleanMyTV grants. */
  focus_usual: boolean
  /** With lift: the tile leans toward the move, then settles. */
  tilt: boolean
  /** Glass's dock and All apps show banners instead of name tiles (launcher 1.13.23). */
  glass_banners: boolean
  /** Carousel and Fan: the app's banner or icon on each card; off, a plain colour. */
  card_icons: boolean
  /** Grid: where each block sits, as arranged in the editor. */
  grid_blocks: GridBlock[]
  /** Glass over the owner's wallpaper, or over its own slate (launcher 1.13.23). */
  glass_backdrop: 'wallpaper' | 'slate' | 'sky'
  /** Glass shows the focused app's name big above the dock; off, only a continue-watching headline (launcher 1.13.36). */
  glass_headline: boolean
  /** banner: each app's own TV banner. The rest redraw every app's logo the same way (launcher 1.5.0). */
  icon_style: 'banner' | 'colour' | 'mono' | 'duo'
  /** Tile outline for the icon styles; banners stay wide. */
  tile_shape: 'wide' | 'square' | 'squircle' | 'round'
  /** Mono: percent of white in the glass behind each logo, 0 to 60 (launcher 1.7.5). */
  tile_glass: number
  /** Shelf: percent of white in a frosted pane behind the dock; 0 is none (launcher 1.13.46). */
  dock_glass: number
  /** Shelf: the same glass in a capsule behind the clock; 0 is none (launcher 1.13.46). */
  clock_glass: number
  /** mono: the clock's own monospace; ui: Home's font (launcher 1.13.46). */
  clock_font: 'mono' | 'ui'
  /** A new wallpaper comes in like a sunrise. */
  intro: boolean
  /** The built-in theme picture the wallpaper is, as "<theme id>:<picture>", or "" for any other. */
  wallpaper_from: string
  // App lock (launcher 1.5.0). The PIN is set with setLockPin and never comes back.
  lock_on: boolean
  lock_apps: string[]
  /** Settings, the Play Store, the uninstaller and Home's Quick settings ask for the PIN too. */
  lock_system: boolean
  /** How long an unlock lasts: until the TV sleeps, until it restarts (Home 1.13.81), 15 minutes, or until another app opens. */
  lock_for: 'sleep' | 'boot' | '15' | 'always'
  /** Locked apps on Home: with a small lock, or left out. */
  lock_show: 'badge' | 'hide'
  // Fireplace (launcher 1.6.0): a looping video CleanMyTV puts on the TV
  /** Behind Home instead of the picture. */
  fire_wall: boolean
  /** Crackle full screen and as the screensaver. */
  fire_sound: boolean
  /** Crackle behind Home too; off so browsing stays quiet. */
  fire_wall_sound: boolean
  fire_volume: number
  /** Full screen: minutes until the fire goes out and the TV sleeps; 0 burns on. */
  fire_timer: number
  /** Phone apps with no TV banner go in an Other apps folder (launcher 1.7.4). */
  other_apps: boolean
  /** The TV's tuner as Live TV in the Inputs menu (launcher 1.7.5). */
  live_tv: boolean
  /** Slideshow (launcher 1.7.0): a new wallpaper every this many minutes; 0 is off. */
  slide_minutes: number
  /** The slideshow's pictures: the owner's own, or the current theme's. */
  slide_from: 'mine' | 'theme'
  clock: 'time_date' | 'time' | 'off'
  /** A name for "Good evening, …"; empty for none. */
  greeting: string
  /** The Wi-Fi for the Guest Wi-Fi QR code. Private: kept out of the log and reports. */
  wifi_name: string
  wifi_password: string
  wifi_security: 'WPA' | 'WEP' | 'nopass'
  /** The apps guest mode shows. */
  guest_apps: string[]
  /** Minutes without a button press before Home shows only the wallpaper and clock, 0 (off) to 60. */
  idle_minutes: number
  /** Weather next to the clock; off while blank. */
  weather_place: string
  weather_lat: number
  weather_lon: number
  weather_unit: 'c' | 'f'
  /** The next four hours under the weather: time, sky and temperature. */
  weather_hours: boolean
  /** The next 5 days under the weather (#143). */
  weather_days: boolean
  /** Free memory under the clock (launcher 1.7.5). */
  memory: boolean
  /** Day and night looks take turns at day_at and night_at, minutes past midnight (launcher 1.7.5). */
  day_night: boolean
  day_at: number
  night_at: number
  /** Day starts at sunrise and night at sunset at the weather place, in place of day_at and night_at (launcher 1.13.79). */
  day_sun: boolean
  /** Bedtime: the TV turns off at bedtime_at, minutes past midnight, on bedtime_days, 1 Monday to 7 Sunday (launcher 1.13.4). */
  bedtime_on: boolean
  bedtime_at: number
  bedtime_days: number[]
  /** HDMI and the other inputs as tiles, listed with the apps (launcher 1.13.4). */
  input_tiles: boolean
  /** Screen time: a note on the TV once it has been on this many minutes in a day, 0 for none; and the dashboard behind the PIN (launcher 1.13.7). */
  screen_goal: number
  /** The Screen time card on Home: colours as #RRGGBB, empty for the default, and the background's opacity, 0 to 100. */
  st_bg: string
  st_opacity: number
  st_text: string
  st_bars: string
  lock_screentime: boolean
  // Music bars
  visualiser: boolean
  viz_style: 'bars' | 'mirror' | 'wave'
  viz_bars: number
  /** Percent of the screen height, 4 to 40. */
  viz_height: number
  viz_opacity: number
  viz_colour: 'accent' | 'rainbow' | 'white'
  viz_peaks: boolean
  /** Percent, 25 to 300. */
  viz_sensitivity: number
  /** Read only: a wallpaper is set. */
  has_wallpaper?: boolean
  /** Read only: the TV's HDMI and other ports, as the Inputs menu names them (launchers after 1.12.0). */
  tv_inputs?: TvInput[]
  /** Read only: the quick-settings icons this TV can open (others are hidden on the TV). */
  quick_available?: QuickId[]
  /** Read only: false on a fresh install that has no settings yet (launcher 1.1.0 and later). */
  configured?: boolean
  /** Read only: an app lock PIN is set. */
  lock_pin_set?: boolean
  /** Read only: how many built-in themes are on the TV for its carousel. */
  themes_on_tv?: number
  /** Read only: the fireplace video is on the TV. */
  fire_on_tv?: boolean
  /** Read only: how many slideshow pictures are on the TV. */
  slides_on_tv?: number
  /** Read only: the note on Home, empty when there's none. */
  note_on_tv?: string
  /** Read only: the launcher may change TV settings (Quick settings panel). */
  can_change_settings?: boolean
  /** Read only: a low-memory TV, where Android gives no app what Now playing needs (#156). */
  low_ram?: boolean
  /** Read only: which looks are saved for the day and night switch. */
  looks_saved?: LookSlot[]
  /** Packages CleanMyTV keeps switched off, set by the app, so the TV can tell when a system update brings them back. */
  switched_off?: string[]
}

/** One picture of a built-in theme, for the TV's own theme carousel. */
export interface ThemePackItem {
  id: string
  name: string
  look: Partial<HomeConfig>
  /** Which picture of the theme, 0 to 3. */
  picture: number
  /** JPEG in base64. */
  jpeg: string
}

/** The look of CleanMyTV Home, from a built-in theme or a .cmtvtheme file (src/shared/themes.ts). */
export interface HomeTheme {
  name: string
  /** Only the look settings in THEME_KEYS. */
  look: Partial<HomeConfig>
  /** JPEG in base64, null for no wallpaper, or left out to keep the TV's. */
  wallpaper?: string | null
  /** The built-in theme picture the wallpaper is ("<theme id>:<picture>"), so the TV can show its other pictures. */
  from?: string
}

/** The look kept on this computer from before the first theme on the connected TV. */
export interface ThemeBackup {
  /** Epoch ms, or null when nothing is saved. */
  savedAt: number | null
  /** The saved look includes the wallpaper. */
  withWallpaper: boolean
  /** Nothing saved yet, and the TV's wallpaper wasn't sent from this computer, so it can't be. */
  wallpaperAtRisk: boolean
}

/** A TV this app has connected to before. */
export interface KnownTv {
  host: string
  device?: string
  model?: string
  manufacturer?: string
  /** Probe.id: tells this TV from another of the same model. */
  id?: string
  /** A small JPEG snapshot of the TV screen, as a data URL. */
  thumb?: string
  thumbAt?: number
  lastUsed: number
}

/** What Share my list puts in a GitHub issue. No address, serial, Wi-Fi name or account. */
export interface ShareData {
  app: string
  tv: { manufacturer: string; model: string; device: string; product: string; android: string; sdk: number; build: string; fingerprint: string }
  /** The bundled list that matched this TV, if any. */
  matched: string | null
  /** The app that answers the Home button now. */
  home: string | null
  /** The TV's own launcher, when the app knows it. */
  stockLauncher: string | null
  /** Each list Clean up applied on this TV. */
  lists: ShareList[]
  /** A launcher kept on for this TV, and whether the owner chose it or the TV needs it. */
  keptLauncher: { pkg: string; why: 'owner' | 'tv' } | null
}

export interface ShareList {
  id: string
  title: string
  /** Switched off with this list; `on` when it is on again. */
  off: { pkg: string; note: string; on?: boolean }[]
  /** On the TV and left on: for a bundled list, what it suggests; for the custom list, what was offered. */
  kept: { pkg: string; note: string }[]
}

export interface InstallResult extends ApplyResult {
  /** The installed launcher was signed with another key; ask before replacing it. */
  incompatible?: boolean
}

export interface TvApp {
  pkg: string
  label: string
  /** True for apps with a TV (leanback) entry; false for phone apps the launcher only shows from the library. */
  tv: boolean
}

export interface ImageFile {
  name: string
  /** JPEG bytes, base64, already sized for the TV by the renderer. */
  base64: string
}

export interface SystemState {
  sdk: number
  privateDnsMode: string
  privateDnsHost: string
  /** window_animation_scale; "null" when never set. */
  animationScale: string
  /** match_content_frame_rate, Android 12 and later: 0 never, 1 only when smooth (the default, also "null"), 2 always. "" on older TVs. */
  matchFrameRate: string
  /** /data in KB; null when df can't tell. */
  storage: { freeKb: number; totalKb: number } | null
}

/** How the TV is doing: memory, time since the last restart, temperature and chip. */
export interface TvHealth {
  memTotalMb: number
  memFreeMb: number
  /** Seconds since the TV last started. */
  uptimeS: number
  /** The hottest chip sensor in °C; null when the TV doesn't say. */
  tempC: number | null
  /** ro.board.platform, or ro.hardware when that is empty. */
  chip: string
  cores: number
}

/** One app's share of the TV's storage, in bytes. */
export interface AppSize {
  pkg: string
  /** The app's code: the APK and its updates. */
  app: number
  /** Unknown (undefined) when the TV hasn't measured its apps' data yet. */
  data?: number
  cache?: number
  state: PackageState
  /** A system app carrying an update from the Play Store, which Remove update takes off again. */
  updated: boolean
}

export interface AppSizes {
  storage: { freeKb: number; totalKb: number } | null
  /** Biggest first. */
  apps: AppSize[]
  /** diskstats: Android's own measurement of code, data and cache. code: only the code of apps outside the system image. */
  source: 'diskstats' | 'code'
}

/** What a backup file holds and what restoring it on the connected TV would do. */
export interface BackupPreview {
  file: string
  savedAt: string
  /** The TV it was saved from, as "manufacturer model". */
  tv: string
  /** It was saved from another model than the connected TV. */
  otherModel: boolean
  /** Packages it switches off that are on now. */
  switchOff: string[]
  /** Packages in the backup that this TV doesn't have. */
  missing: string[]
  /** CleanMyTV Home settings: put on the TV, none in the file, or the TV has no CleanMyTV Home. */
  home: 'apply' | 'none' | 'not-installed'
}

/** An .apk the owner picked, read before it goes to the TV. */
/** Open Shelf, the project's app store for the TV: the version on the TV and the newest release. */
export interface OpenShelfInfo {
  installed: string | null
  latest: string | null
  /** The TV has an older version than the newest release. */
  update: boolean
}

export interface SideloadInfo {
  file: string
  size: number
  package: string
  versionName: string | null
  /** The version on the TV now, or null when it isn't installed. */
  installed: string | null
}

export interface DownloadProgress {
  /** A tool download, 'sideload' while an app goes up to the TV, or 'update' for a new CleanMyTV. */
  tool: ToolId | 'sideload' | 'update'
  received: number
  total: number
  phase: 'download' | 'extract' | 'install' | 'done' | 'error'
  message?: string
}

export interface LogLine {
  /** Which job wrote it: 'debloat', 'restore', 'install', 'theme', 'build', 'pair', 'system'. */
  task: string
  level: 'info' | 'cmd' | 'warn' | 'error' | 'ok'
  text: string
  time: number
}

/** A download for the background sources, made by the main process. */
export interface WebResponse {
  status: number
  contentType: string
  base64: string
}

export interface CytvApi {
  platform: 'darwin' | 'win32' | 'linux'
  /** The window's language, for the messages the main process sends it. */
  setLanguage(lang: Lang): Promise<void>

  // Connection
  scan(): Promise<ScanHit[]>
  /** TVs advertising themselves right now. Starts listening on the first call. */
  discover(): Promise<FoundTv[]>
  stopDiscovery(): Promise<void>
  connect(host: string): Promise<ConnStatus>
  disconnect(): Promise<void>
  status(): Promise<ConnStatus>
  lastHost(): Promise<string | null>
  /**
   * Connects to the TV used last time, at the address saved then, and checks the same model answers.
   * If it doesn't, the status has `moved` set and the user picks the TV from a scan. Null when no TV was saved.
   */
  reconnect(): Promise<ConnStatus | null>
  /** Port 5555 refuses or ignores connections (after debugging was switched off). */
  checkAdbClosed(host: string): Promise<{ closed: boolean; message: string }>
  /** Asks GitHub for a newer CleanMyTV: on the first call each launch, and whenever `force` is set; else from the last hour's answer. */
  checkUpdate(force?: boolean): Promise<UpdateInfo>
  /** Whether the app checks each known TV once a day for apps that came back on. */
  dailyCheck(): Promise<boolean>
  /** Turns the daily check on or off; answers the new setting. */
  setDailyCheck(on: boolean): Promise<boolean>
  /** Downloads the new version for this computer and checks it against the release's SHA256SUMS.txt. */
  downloadUpdate(): Promise<ApplyResult>
  /** Installs the downloaded version; the app quits and opens again. */
  installUpdate(): Promise<ApplyResult>
  /** Restarts the TV, reconnects, and checks a home screen comes up; puts the stock launcher back if not. */
  bootCheck(): Promise<BootCheckResult>
  /** Wireless-debugging pairing with Google's adb (downloaded on demand), then opens port 5555. */
  pair(host: string, pairPort: number, code: string, connectPort: number): Promise<ApplyResult>

  /** App, computer and TV details for a bug report: no address, serial or settings. */
  bugReport(): Promise<string>
  /** One file for a GitHub issue: computer, TV, packages, Home's settings, this session's log and the TV's log. The path, or null if cancelled. */
  saveReport(): Promise<string | null>
  /** Record a problem: notes the TV's clock, so Stop gets the TV's log from here on. */
  recordStart(): Promise<void>
  /** The TV's log since recordStart with the bug report details, saved where the person picks. Null if they cancel. */
  recordStop(): Promise<string | null>
  recordCancel(): Promise<void>
  /** The TV's details and what Clean up switched off and kept, for a "Share my list" issue. */
  shareInfo(): Promise<ShareData>
  /** What commonly breaks after Clean up, checked on the TV: keyboard, Home, the remote's voice, the screensaver. */
  checkup(): Promise<CheckupItem[]>
  /** Puts one check-up item right, then checks again. */
  checkupFix(id: CheckupId): Promise<CheckupItem[]>

  // Readiness
  checks(): Promise<CheckItem[]>
  download(tool: ToolId): Promise<ApplyResult>

  // Debloat
  lists(): Promise<DebloatListSummary[]>
  plan(listId: string): Promise<DebloatPlan>
  /** Every package on the TV, to add one to a list by hand. */
  tvPackages(): Promise<DebloatEntry[]>
  applyDebloat(req: DebloatApplyRequest): Promise<ApplyResult>
  restore(listId: string): Promise<ApplyResult>
  /** Stop keeping these packages off with this list, leaving them as they are on the TV (#209). */
  keepOn(listId: string, pkgs: string[]): Promise<ApplyResult>
  /** Packages this app switched off on the connected TV that are on again, by list. */
  cameBack(): Promise<CameBack[]>
  /** What this app switched off on the TV that could cause the symptom, in steps. */
  brokeSteps(symptom: SymptomId): Promise<BrokeSteps>
  /** Turns those packages back on through Clean up's own path, and Clean up leaves them on from then on. */
  brokeFix(symptom: SymptomId, packages: string[]): Promise<ApplyResult>
  /** Saves the TV's clean-up and CleanMyTV Home settings to a JSON file the owner picks. The path, or null if cancelled. */
  saveBackup(): Promise<string | null>
  /** Opens a backup file the owner picks and says what restoring it would do. Null if cancelled. */
  openBackup(): Promise<BackupPreview | null>
  /** Restores the backup opened last: the clean-up through Clean up's own path, then Home's settings. */
  restoreBackup(): Promise<ApplyResult>

  // CleanMyTV Home
  /** Give Home back to the stock launcher, leaving CleanMyTV Home installed. */
  useStockLauncher(): Promise<ApplyResult>
  /** Launchers the owner installed that could be Home instead (#82). */
  otherLaunchers(): Promise<string[]>
  /** Makes one of those Home, leaving CleanMyTV Home installed. */
  useOtherLauncher(pkg: string): Promise<ApplyResult>
  /** Keeps Google TV's launcher on beside CleanMyTV Home, for apps that need it, or switches it off again. */
  keepGoogleLauncher(on: boolean): Promise<ApplyResult>
  /** Uninstall the CleanYourTV launcher that CleanMyTV 0.1.x installed, once it isn't Home. */
  removeOldLauncher(): Promise<ApplyResult>
  homeStatus(): Promise<HomeStatus>
  /** Installs or updates CleanMyTV Home and makes it Home, putting the old Home back if that fails. */
  /** `stock`: the TV's own launcher, when the owner picked it. */
  installHome(stock?: string): Promise<InstallResult>
  /** Make the installed CleanMyTV Home the Home screen. */
  useHome(stock?: string): Promise<ApplyResult>
  /** The apps CleanMyTV Home shows, named as on the TV. */
  homeApps(): Promise<TvApp[]>
  readHomeConfig(): Promise<HomeConfig>
  /** Studio design is stored separately from HomeConfig and transferred in bounded ADB chunks. */
  readDesignDocument(): Promise<DesignDocument | null>
  setDesignDocument(document: DesignDocument): Promise<void>
  clearDesignDocument(): Promise<void>
  /** Applies on the TV straight away; returns what the launcher now has. */
  setHomeConfig(change: Partial<HomeConfig>): Promise<HomeConfig>
  /** Turns the remote-button service on or off on the TV. */
  setRemoteButtons(on: boolean): Promise<HomeConfig>
  /** Sets the app lock PIN (4 to 6 digits). The TV keeps it hashed; nothing can read it back. */
  setLockPin(pin: string): Promise<HomeConfig>
  /** Turns the app lock on or off; the PIN and the list stay. */
  setAppLock(on: boolean): Promise<HomeConfig>
  /** Forgets the PIN and turns the lock off. */
  clearAppLock(): Promise<HomeConfig>
  /** Replaces the themes on the TV: begin, one call per picture, then end with the order. */
  themePackBegin(): Promise<void>
  themePackPut(item: ThemePackItem): Promise<void>
  themePackEnd(order: string[]): Promise<HomeConfig>
  /** Takes the built-in themes off the TV; themes saved on the TV stay. */
  themePackRemove(): Promise<HomeConfig>
  /** Puts the fireplace on the TV, shows it now, makes it the screensaver, or takes it off. */
  fireplace(action: 'put' | 'show' | 'saver' | 'remove'): Promise<ApplyResult>
  /** Picks a video on this computer and sends it as the fireplace (#131); null when nothing was picked. */
  fireplaceOwn(): Promise<ApplyResult | null>
  /** The name of the video sent as this TV's fireplace, when it isn't the built-in one. */
  fireplaceVideo(): Promise<string | null>
  /** Replaces the slideshow's pictures (prepared JPEGs in base64); an empty list clears them. */
  setSlides(jpegs: string[]): Promise<HomeConfig>
  /** Makes the slideshow the TV's screensaver. */
  slidesSaver(): Promise<ApplyResult>
  /** Leaves a note on Home until someone presses OK; an empty one takes it down. */
  setTvNote(text: string): Promise<HomeConfig>
  /** The last buttons the TV received, newest last. */
  homeKeys(): Promise<KeyPress[]>
  /** Every day of Screen time CleanMyTV Home has. */
  screenTime(): Promise<ScreenTimeData>
  /** Forgets the saved days. Android's own last week comes back on the next look. */
  screenTimeClear(): Promise<ScreenTimeData>
  /** Saves the days from `from` to `to` (YYYY-MM-DD) as a CSV file. Null when the save was cancelled. */
  saveScreenTimeCsv(from: string, to: string): Promise<string | null>
  /** Keeps Home's look and wallpaper as they are now, as the day or night look. */
  saveHomeLook(slot: LookSlot): Promise<HomeConfig>
  /** The TV's look and wallpaper become a theme on the TV with this name, or update the one of that name. */
  saveThemeOnTv(name: string): Promise<HomeConfig>
  /** A prepared JPEG (base64) for the home screen, or null to remove it. */
  setHomeWallpaper(jpegBase64: string | null): Promise<HomeConfig>
  /** A picture the window can't open (HEIC), as JPEG bytes. Mac only; elsewhere it fails with a message. */
  pictureToJpeg(bytes: Uint8Array): Promise<Uint8Array>
  /** Puts a theme on the TV. Before the first one, saves the TV's look on this computer. */
  applyHomeTheme(theme: HomeTheme): Promise<HomeConfig>
  /** The look saved before the first theme on this TV, if any. */
  themeBackup(): Promise<ThemeBackup>
  /** Puts that look back on the TV and forgets it. */
  restoreThemeBackup(): Promise<HomeConfig>
  forgetThemeBackup(): Promise<void>
  /** Saves the TV's current look to a .cmtvtheme file the owner picks; null if they cancel. */
  saveHomeTheme(name: string): Promise<ApplyResult | null>

  // TVs
  /** TVs connected before, most recent first. */
  knownTvs(): Promise<KnownTv[]>
  /** Connect to a TV from that list, checking the same model answers there. */
  connectKnown(host: string): Promise<ConnStatus>
  forgetTv(host: string): Promise<KnownTv[]>
  /** Saves a small snapshot (JPEG data URL, under 200 KB) for the connected TV. */
  saveTvThumb(host: string, dataUrl: string): Promise<KnownTv[]>

  /** PNG of the TV screen as a data URL. */
  screenshot(): Promise<string>
  /** Saves the last snapshot where the owner picks, and shows it in the folder. The path, or null if cancelled. */
  saveScreenshot(): Promise<string | null>
  /** The same for the TV list's picture, taken in the background: null instead of an error. */
  thumbShot(): Promise<string | null>
  /** HTTPS GET from Bing only (the page itself has no network access). */
  webGet(url: string): Promise<WebResponse>

  // TV extras
  systemState(): Promise<SystemState>
  health(): Promise<TvHealth>
  /** [anyway]: set it even when the host doesn't answer from the computer (a network that blocks 853 there). */
  setPrivateDns(host: string | null, anyway?: boolean): Promise<ApplyResult>
  /** Stops a long job at its next step: 'sideload' (the upload) or 'bootcheck' (the wait for a restart) (D11). */
  stopJob(job: 'sideload' | 'bootcheck'): Promise<void>
  setAnimationScale(scale: number): Promise<ApplyResult>
  /** Match content frame rate: 0 never, 1 only when the switch is smooth, 2 always (Android 12+). */
  setMatchFrameRate(mode: number): Promise<ApplyResult>
  /** Switches Google's Ambient screensaver apps back on and makes it the screensaver (#57). */
  fixScreensaver(): Promise<ApplyResult>
  /** What an .apk on this computer is, and the version the TV has. */
  sideloadInfo(path: string): Promise<SideloadInfo>
  /** Installs an .apk on this computer on the TV. */
  sideload(path: string): Promise<ApplyResult>
  /** Open Shelf on the TV and its newest release. */
  openShelf(): Promise<OpenShelfInfo>
  /** Downloads the newest Open Shelf from GitHub and installs it on the TV. */
  installOpenShelf(): Promise<ApplyResult>
  /** The path of a file dropped on or picked in the window. */
  pathForFile(file: File): string
  /** Clears every app's cache on the TV. */
  clearCaches(): Promise<ApplyResult>
  /** Free space and what each app takes, biggest first. */
  appSizes(): Promise<AppSizes>
  /** Takes the Play Store update off a switched-off system app; the version the TV came with stays, switched off. */
  removeUpdate(pkg: string): Promise<ApplyResult>
  key(keycode: number): Promise<void>
  reboot(): Promise<void>

  // Events
  onLog(cb: (line: LogLine) => void): () => void
  onProgress(cb: (p: DownloadProgress) => void): () => void
  onStatus(cb: (s: ConnStatus) => void): () => void
}

declare global {
  interface Window {
    cytv: CytvApi
  }
}

/**
 * The score a list needs before the guided run applies it without asking (D5): the TV's device name (5), or its
 * model and brand (4 + 1). A model alone isn't enough: "Android TV" is the model of many boxes and is in hundreds
 * of lists. Below that the guided run sends the owner to Clean up to pick a list by hand.
 */
export const GUIDED_MIN_SCORE = 5

/** The list the guided run would apply on its own, or null when none matches the TV closely enough. */
export function guidedList(lists: DebloatListSummary[]): DebloatListSummary | null {
  const best = lists.reduce<DebloatListSummary | null>((a, b) => (!a || b.score > a.score ? b : a), null)
  return best && best.score >= GUIDED_MIN_SCORE ? best : null
}
