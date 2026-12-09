import type { HomeGroup } from './api'

/**
 * Where new apps go once the rows change from [before] to [after]. While a row's name is being typed it can be
 * empty for a moment; [at] remembers that row so the name typed next still takes the new apps.
 */
export function followNewApps(to: string, before: HomeGroup[], after: HomeGroup[], at: { current: number | null }): string {
  if (to === '' || to === 'dock') return to
  const i = at.current ?? before.findIndex((g) => g.name.trim() === to)
  if (i < 0) return to
  // Moved or untouched: the same row is still there under its name.
  const same = before[i]
  if (after.includes(same)) {
    if (at.current === null) return to
    const name = same.name.trim()
    at.current = name ? null : after.indexOf(same)
    return name || to
  }
  if (before.length !== after.length) {
    at.current = null
    return ''
  }
  const name = after[i].name.trim()
  if (!name) {
    at.current = i
    return to
  }
  at.current = null
  return name
}
