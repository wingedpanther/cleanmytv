import { useEffect, useState, type ReactNode } from 'react'
import type { ScreenProps } from '../App'
import type { BootCheckResult } from '@shared/api'
import { Busy, CheckupCard, errorText } from '../components/ui'
import { usbOffWhileDebugging } from '../lib/usb'
import { t } from '../lib/i18n'

const STEPS = [
  t('On the TV, open Developer options and turn off USB debugging.'),
  t('Turn off Network debugging, ADB debugging or Wireless debugging if your TV has it.'),
  t('Optional: choose Revoke USB debugging authorisations, so no computer is trusted any more. Skip this to avoid the Allow prompt next time.'),
  t('Restart the TV.')
]

export function Finish({ status, markDone }: ScreenProps): ReactNode {
  const [host, setHost] = useState(status.host ?? '')
  const [ticks, setTicks] = useState<boolean[]>(STEPS.map(() => false))
  const [checking, setChecking] = useState(false)
  const [res, setRes] = useState<{ closed: boolean; message: string } | null>(null)
  const [restarting, setRestarting] = useState(false)
  const [boot, setBoot] = useState<BootCheckResult | null>(null)
  const [sawHome, setSawHome] = useState(false)
  // Debugging is the only way back into a TV that boots to a black screen (#33): it stays on until a restart has worked.
  const safe = boot?.ok === true || sawHome

  useEffect(() => {
    if (!host) window.cytv.lastHost().then((h) => h && setHost(h))
  }, [])

  async function check(): Promise<void> {
    setChecking(true)
    setRes(null)
    try {
      const r = await window.cytv.checkAdbClosed(host.trim())
      setRes(r)
      if (r.closed) markDone('finish')
    } catch (e) {
      setRes({ closed: false, message: errorText(e) })
    } finally {
      setChecking(false)
    }
  }

  async function restartCheck(): Promise<void> {
    setRestarting(true)
    setBoot(null)
    try {
      setBoot(await window.cytv.bootCheck())
    } catch (e) {
      setBoot({ ok: false, reconnected: false, summary: errorText(e) })
    } finally {
      setRestarting(false)
    }
  }

  return (
    <>
      <h1>{t('Finish and lock')}</h1>
      <p className="lede">
        {t("Network debugging is a plain-text shell on port 5555. On some TVs any device on your Wi-Fi can use it without the Allow prompt. Close it when you're done. The home screen and the clean-up keep working without it. Turn it on again any time you want to change something from this app.")}
      </p>

      {usbOffWhileDebugging(status.probe) && (
        <div className="notice warn">
          {t("On this TV, USB drives and USB Ethernet adapters don't work while debugging is on. Switch it off below and restart the TV to get them back.")}
        </div>
      )}

      {status.state === 'connected' && <CheckupCard auto={false} />}

      <div className="card white">
        <h2>{t('1. Restart check')}</h2>
        <p className="muted">
          {t('Restart the TV once while debugging is still on. If it comes back to a black screen, the app can still put the stock launcher back. With debugging off, only a factory reset could.')}
        </p>
        <div className="row">
          <button className="btn primary" onClick={restartCheck} disabled={restarting || status.state !== 'connected'}>
            {t('Restart the TV and check')}
          </button>
          {restarting && <Busy text={t('Restarting the TV and waiting for its home screen. This can take 3 minutes')} />}
          {restarting && <button className="btn ghost" onClick={() => void window.cytv.stopJob('bootcheck')}>{t('Stop waiting')}</button>}
          {!restarting && status.state !== 'connected' && !boot && <span className="small muted">{t('Connect to the TV first.')}</span>}
        </div>
        {boot && (
          <div className={`notice ${boot.ok ? 'ok' : 'error'}`} style={{ marginTop: 16, marginBottom: 0 }}>
            <b>{boot.summary}</b> {boot.advice}
          </div>
        )}
        {!boot?.ok && (
          <label className="row small" style={{ marginTop: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={sawHome} onChange={(e) => setSawHome(e.target.checked)} />
            <span>{t('I restarted the TV myself and its home screen came up')}</span>
          </label>
        )}
      </div>

      {/* inert, not only greyed: a greyed card still took Tab (D23). */}
      <div className="card" style={safe ? undefined : { opacity: 0.5, pointerEvents: 'none' }} aria-disabled={!safe} inert={!safe}>
        <h2>{t('2. On the TV')}</h2>
        {!safe && <p className="small muted">{t('Do the restart check first.')}</p>}
        <ul className="checklist">
          {STEPS.map((s, i) => (
            <li key={i} className="check" style={{ gridTemplateColumns: 'auto 1fr' }}>
              <label className="row" style={{ cursor: 'pointer', gridColumn: '1 / 3' }}>
                <input type="checkbox" checked={ticks[i]} onChange={(e) => setTicks(ticks.map((t, j) => (j === i ? e.target.checked : t)))} />
                <span style={{ textDecoration: ticks[i] ? 'line-through' : undefined, opacity: ticks[i] ? 0.6 : 1 }}>{s}</span>
              </label>
            </li>
          ))}
        </ul>
        {status.state === 'connected' && (
          <p className="small muted" style={{ marginTop: 10 }}>
            {t('The app is still connected. Turning debugging off ends the connection, which is expected.')}
          </p>
        )}
      </div>

      <div className="card white">
        <h2>{t('Coming back later')}</h2>
        <p className="muted" style={{ marginBottom: 8 }}>
          {t('To change the wallpaper, the app order or anything else on the home screen:')}
        </p>
        <ol className="small" style={{ margin: '0 0 8px', paddingLeft: 20 }}>
          <li>{t('On the TV, turn USB debugging on again (and Network or ADB debugging if your TV has it).')}</li>
          <li>{t('Open this app. It reconnects to the TV by itself, finds it again if its address changed, and opens the Home screen step.')}</li>
          <li>{t('If you revoked the authorisations, choose Allow on the TV once more.')}</li>
          <li>{t('Apply your changes, then turn debugging off again.')}</li>
        </ol>
        <p className="small muted" style={{ margin: 0 }}>
          {t('The app reads what is on the TV before you edit, so you always start from the current wallpaper and order. Some Google TVs that needed a pairing code close port 5555 when they restart; the app shows the pairing form again if so.')}
        </p>
      </div>

      <div className="card white">
        <h2>{t('3. Check from this computer')}</h2>
        <p className="muted">{t('Once the TV has restarted, check that port 5555 no longer answers.')}</p>
        <div className="row">
          <input type="text" value={host} onChange={(e) => setHost(e.target.value)} placeholder="192.168.1.50" style={{ width: 200 }} />
          <button className="btn primary" onClick={check} disabled={!safe || checking || !/^\d{1,3}(\.\d{1,3}){3}$/.test(host.trim())}>
            {t('Check port 5555 is closed')}
          </button>
          {checking && <Busy text={t('Knocking on port 5555')} />}
        </div>
        {res && (
          <div className={`notice ${res.closed ? 'ok' : 'warn'}`} style={{ marginTop: 16, marginBottom: 0 }}>
            <b>{res.closed ? t('Closed.') : t('Still open.')}</b> {res.message}
          </div>
        )}
      </div>
    </>
  )
}
