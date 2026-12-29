// Android TV sends some remote buttons, such as Guide, TV and Input, straight to one app that the TV maker
// names (GlobalKeyManager, from the firmware's global_keys.xml). No other app sees those presses, not even
// CleanMyTV Home's button service, so while that app is switched off the button does nothing. On some TVs it
// is the live TV app, on others the stock launcher, which goes off when Home takes over (#161, Discord).
import * as T from './tv'
import { t } from './i18n'

/** Global key name without KEYCODE_ -> the package that receives it, from `dumpsys window policy`. */
export function parseGlobalKeys(dump: string): Map<string, string> {
  const out = new Map<string, string>()
  // Android 10 and later: "KEYCODE_GUIDE=com.google.android.tv/com.google.android.tv.receiver.GlobalKeyReceiver,..."
  // Older ones print the component as ComponentInfo{pkg/cls}.
  for (const m of dump.matchAll(/\bKEYCODE_([A-Z0-9_]+)=(?:ComponentInfo\{)?([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+)\//g)) {
    out.set(m[1], m[2])
  }
  return out
}

export async function globalKeys(): Promise<Map<string, string>> {
  const dump = await T.tv().shell('dumpsys window policy').catch(() => '')
  return parseGlobalKeys(dump)
}

/** A button's name as the Remote buttons tab says it, else Android's own, tidied: TV_TELETEXT -> "Tv teletext". */
function buttonName(key: string): string {
  const known: Record<string, () => string> = {
    GUIDE: () => t('Guide'),
    TV: () => t('TV'),
    TV_INPUT: () => t('Input'),
    SETTINGS: () => t('Settings'),
    INFO: () => t('Info'),
    MENU: () => t('Menu'),
    SEARCH: () => t('Search')
  }
  return known[key]?.() ?? key.charAt(0) + key.slice(1).toLowerCase().replace(/_/g, ' ')
}

/** The buttons on this TV's remote that only [pkg] hears, by name. */
export function buttonsFor(pkg: string, keys: Map<string, string>): string[] {
  return [...keys].filter(([, p]) => p === pkg).map(([key]) => buttonName(key))
}

/** "the Guide button on the remote", "the Guide, TV and Input buttons on the remote" (as one list). */
export function buttonsPhrase(buttons: string[]): string {
  return buttons.length === 1
    ? t('the {button} button on the remote', { button: buttons[0] })
    : t('the {buttons} buttons on the remote', { buttons: buttons.join(', ') })
}
