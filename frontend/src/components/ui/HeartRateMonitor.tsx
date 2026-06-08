'use client'
import { useState, useEffect, useRef } from 'react'

interface Props {
  onHeartRateUpdate?: (hr: number) => void
}

export default function HeartRateMonitor({ onHeartRateUpdate }: Props) {
  const [connected, setConnected] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [heartRate, setHeartRate] = useState<number | null>(null)
  const [deviceName, setDeviceName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<number[]>([])
  const [rrIntervals, setRrIntervals] = useState<number[]>([])
  const deviceRef = useRef<any>(null)
  const charRef = useRef<any>(null)

  const HEART_RATE_SERVICE = 0x180D
  const HEART_RATE_MEASUREMENT = 0x2A37

  const parseHeartRate = (value: DataView) => {
    const flags = value.getUint8(0)
    const rate16Bits = flags & 0x1
    let hr: number
    let index = 1
    if (rate16Bits) { hr = value.getUint16(index, true); index += 2 }
    else { hr = value.getUint8(index); index += 1 }
    const rrPresent = flags & 0x10
    const rr: number[] = []
    if (rrPresent) {
      while (index + 1 < value.byteLength) {
        rr.push(value.getUint16(index, true) / 1024 * 1000)
        index += 2
      }
    }
    return { hr, rr }
  }

  const handleHeartRateChange = (event: any) => {
    const { hr, rr } = parseHeartRate(event.target.value)
    setHeartRate(hr)
    setHistory(prev => [...prev.slice(-29), hr])
    if (rr.length > 0) setRrIntervals(prev => [...prev.slice(-9), ...rr])
    onHeartRateUpdate?.(hr)
  }

  const connect = async () => {
    if (!(navigator as any).bluetooth) {
      setError('Web Bluetooth not supported. Use Chrome or Edge on desktop.')
      return
    }
    setConnecting(true); setError(null)
    try {
      const device = await (navigator as any).bluetooth.requestDevice({
        filters: [{ services: [HEART_RATE_SERVICE] }, { namePrefix: 'Polar' }],
        optionalServices: [HEART_RATE_SERVICE],
      })
      deviceRef.current = device
      setDeviceName(device.name || 'Polar Device')
      device.addEventListener('gattserverdisconnected', () => {
        setConnected(false); setHeartRate(null); setDeviceName(null)
      })
      const server = await device.gatt.connect()
      const service = await server.getPrimaryService(HEART_RATE_SERVICE)
      const characteristic = await service.getCharacteristic(HEART_RATE_MEASUREMENT)
      charRef.current = characteristic
      await characteristic.startNotifications()
      characteristic.addEventListener('characteristicvaluechanged', handleHeartRateChange)
      setConnected(true)
    } catch (err: any) {
      if (err.name !== 'NotFoundError') setError(err.message || 'Failed to connect')
    } finally {
      setConnecting(false)
    }
  }

  const disconnect = async () => {
    if (charRef.current) {
      try { await charRef.current.stopNotifications(); charRef.current.removeEventListener('characteristicvaluechanged', handleHeartRateChange) } catch {}
    }
    if (deviceRef.current?.gatt?.connected) deviceRef.current.gatt.disconnect()
    setConnected(false); setHeartRate(null); setDeviceName(null); setHistory([])
  }

  useEffect(() => () => { disconnect() }, [])

  const hrv = rrIntervals.length > 1
    ? Math.round(Math.sqrt(rrIntervals.slice(1).reduce((sum, rr, i) => sum + Math.pow(rr - rrIntervals[i], 2), 0) / (rrIntervals.length - 1)))
    : null

  const avgHR = history.length > 0 ? Math.round(history.reduce((a, b) => a + b, 0) / history.length) : null
  const maxHR = history.length > 0 ? Math.max(...history) : null
  const minHR = history.length > 0 ? Math.min(...history) : null

  const getZone = (hr: number) => {
    if (hr < 60)  return { label: 'Resting',  color: 'var(--blue)' }
    if (hr < 100) return { label: 'Light',    color: 'var(--green)' }
    if (hr < 140) return { label: 'Moderate', color: 'var(--yellow)' }
    if (hr < 170) return { label: 'Hard',     color: 'var(--orange)' }
    return              { label: 'Maximum',  color: '#ef4444' }
  }

  const zone = heartRate ? getZone(heartRate) : null
  const sparkMax = history.length > 0 ? Math.max(...history) : 200
  const sparkMin = history.length > 0 ? Math.min(...history) : 40
  const sparkPoints = history.map((hr, i) => {
    const x = (i / (history.length - 1 || 1)) * 260
    const y = 40 - ((hr - sparkMin) / ((sparkMax - sparkMin) || 1)) * 36
    return `${x},${y}`
  }).join(' ')

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div className="card-label" style={{ marginBottom: 0 }}>❤️ Heart Rate Monitor</div>
        {connected
          ? <button className="btn btn-ghost" style={{ fontSize: 12, padding: '6px 12px', color: '#ef4444', borderColor: '#ef4444' }} onClick={disconnect}>Disconnect</button>
          : <button className="btn btn-primary" style={{ fontSize: 12, padding: '6px 14px' }} onClick={connect} disabled={connecting}>
              {connecting ? 'Connecting...' : 'Connect Polar H10'}
            </button>
        }
      </div>

      {error && <div style={{ background: '#FEE2E2', borderRadius: 8, padding: '10px 14px', marginBottom: 12, fontSize: 13, color: '#DC2626' }}>{error}</div>}

      {connected ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)', animation: 'pulse-dot 1s infinite' }}/>
            <span style={{ fontSize: 13, color: 'var(--charcoal-light)' }}>{deviceName} · Live</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1, color: zone?.color || 'var(--orange)', fontFamily: 'Playfair Display, serif' }}>{heartRate ?? '—'}</div>
              <div style={{ fontSize: 13, color: 'var(--charcoal-xlight)' }}>BPM</div>
            </div>
            {zone && (
              <div style={{ paddingBottom: 20 }}>
                <span className="badge" style={{ background: zone.color + '22', color: zone.color, fontSize: 13, padding: '6px 14px' }}>Zone: {zone.label}</span>
              </div>
            )}
          </div>
          {history.length > 1 && (
            <div style={{ marginBottom: 14, background: 'var(--bg)', borderRadius: 8, padding: 8 }}>
              <svg width="100%" height="44" viewBox="0 0 260 44" preserveAspectRatio="none">
                <polyline points={sparkPoints} fill="none" stroke={zone?.color || 'var(--orange)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {[['Avg', avgHR ? `${avgHR}` : '—', 'BPM'], ['Max', maxHR ? `${maxHR}` : '—', 'BPM'], ['Min', minHR ? `${minHR}` : '—', 'BPM'], ['HRV', hrv ? `${hrv}` : '—', 'ms']].map(([label, val, unit]) => (
              <div key={label} style={{ background: 'var(--bg)', borderRadius: 8, padding: '10px 8px', textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{val}</div>
                <div style={{ fontSize: 10, color: 'var(--charcoal-xlight)' }}>{label} {unit}</div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>💓</div>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Polar H10 Ready</div>
          <div style={{ fontSize: 13, color: 'var(--charcoal-xlight)', lineHeight: 1.6, maxWidth: 260, margin: '0 auto 12px' }}>
            Click Connect, select your Polar H10 from the browser popup, and see live heart rate + HRV data.
          </div>
          <div style={{ fontSize: 12, color: 'var(--charcoal-xlight)', background: 'var(--bg)', borderRadius: 8, padding: 10 }}>
            Requires Chrome or Edge · Bluetooth must be on
          </div>
        </div>
      )}
    </div>
  )
}
