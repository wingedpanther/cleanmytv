import { describe, expect, it } from 'vitest'
import { buttonsFor, parseGlobalKeys } from '../src/main/globalkeys'

// From an Android TV 14 image's `dumpsys window policy`.
const DUMP14 = `
    GlobalKeyManager:
      KEYCODE_TV=com.google.android.tv/com.google.android.tv.receiver.GlobalKeyReceiver,dispatchWhenNonInteractive=false
      KEYCODE_GUIDE=com.google.android.tv/com.google.android.tv.receiver.GlobalKeyReceiver,dispatchWhenNonInteractive=false
      KEYCODE_TV_INPUT=com.google.android.tv/com.google.android.tv.receiver.GlobalKeyReceiver,dispatchWhenNonInteractive=false
      KEYCODE_SETTINGS=com.vendor.tvsettings/.GlobalKeys,dispatchWhenNonInteractive=true
`

describe('remote buttons only one app hears (#161)', () => {
  it('reads the global key table', () => {
    const keys = parseGlobalKeys(DUMP14)
    expect(keys.get('GUIDE')).toBe('com.google.android.tv')
    expect(keys.get('SETTINGS')).toBe('com.vendor.tvsettings')
    expect(keys.size).toBe(4)
  })

  it('reads the older ComponentInfo form', () => {
    expect(parseGlobalKeys('  KEYCODE_GUIDE=ComponentInfo{com.mitv.tvhome/com.mitv.tvhome.GlobalKeyReceiver}').get('GUIDE')).toBe('com.mitv.tvhome')
  })

  it('names the buttons an app hears', () => {
    const keys = parseGlobalKeys(DUMP14)
    expect(buttonsFor('com.google.android.tv', keys)).toEqual(['TV', 'Guide', 'Input'])
    expect(buttonsFor('com.example.other', keys)).toEqual([])
  })

  it('finds nothing in a dump without the table', () => {
    expect(parseGlobalKeys('WINDOW MANAGER POLICY STATE\n  mSafeMode=false').size).toBe(0)
  })
})
