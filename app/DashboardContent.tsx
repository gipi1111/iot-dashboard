'use client'

import { useEffect, useState } from 'react'
import { initializeApp, getApps, getApp } from 'firebase/app'
import { getFirestore, collection, onSnapshot, query, orderBy, limit, Timestamp } from 'firebase/firestore'
import dynamic from 'next/dynamic'
import { useTheme } from './ThemeProvider'

const MetricChart = dynamic(() => import('./MetricChart').then(mod => mod.default), { ssr: false })

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

interface SensorData {
  t_lm: number
  t_dht: number
  hum: number
  timestamp: Timestamp | string | { seconds: number; nanoseconds: number }
}

type SensorKey = 't_lm' | 't_dht' | 'hum'

const SENSORS: Record<SensorKey, { label: string; unit: string; color: string; icon: string; max: number }> = {
  t_lm: { label: 'Suhu LM35', unit: '°C', color: 'var(--accent-warm)', icon: '🌡️', max: 50 },
  t_dht: { label: 'Suhu DHT22', unit: '°C', color: 'var(--accent-cool)', icon: '🌡️', max: 50 },
  hum: { label: 'Kelembapan', unit: '%', color: 'var(--accent-green)', icon: '💧', max: 100 },
}

function getStatus(key: SensorKey, value: number): { text: string; className: string } {
  const { max } = SENSORS[key]
  if (key === 'hum') {
    if (value < 30) return { text: 'Kering', className: 'text-amber-500' }
    if (value > 70) return { text: 'Lembap', className: 'text-blue-500' }
    return { text: 'Normal', className: 'text-green-500' }
  }
  if (value > max * 0.8) return { text: 'Tinggi', className: 'text-red-500' }
  if (value < max * 0.3) return { text: 'Rendah', className: 'text-blue-500' }
  return { text: 'Normal', className: 'text-green-500' }
}

function toTimeString(ts: SensorData['timestamp']): string {
  if (!ts) return ''
  if (ts instanceof Timestamp) return ts.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  if (typeof ts === 'object' && 'seconds' in ts) return new Date(ts.seconds * 1000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  if (typeof ts === 'string') return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  return ''
}

export function DashboardContent() {
  const { theme, toggleTheme } = useTheme()
  const [data, setData] = useState<SensorData[]>([])
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeSensor, setActiveSensor] = useState<SensorKey>('t_lm')

  useEffect(() => {
    let app
    try {
      if (!getApps().length) {
        app = initializeApp(firebaseConfig)
      } else {
        app = getApp()
      }
    } catch (e) {
      setError('Firebase init failed: ' + (e as Error).message)
      return
    }

    const db = getFirestore(app)
    const q = query(collection(db, 'sensor_log'), orderBy('timestamp', 'desc'), limit(60))

    const unsub = onSnapshot(q,
      (snapshot) => {
        try {
          const docs = snapshot.docs.map(doc => {
            const d = doc.data()
            return {
              t_lm: Number(d.t_lm) || 0,
              t_dht: Number(d.t_dht) || 0,
              hum: Number(d.hum) || 0,
              timestamp: d.timestamp,
            } as SensorData
          })
          setData(docs.reverse())
          if (docs.length > 0) setConnected(true)
          setError(null)
        } catch (e) {
          setError('Data parse error: ' + (e as Error).message)
        }
      },
      (err) => {
        setError('Firestore error: ' + err.message)
        setConnected(false)
      }
    )

    return () => unsub()
  }, [])

  const latest = data[data.length - 1]
  const currentValue = latest?.[activeSensor] ?? 0
  const { label, unit, color, icon, max } = SENSORS[activeSensor]
  const status = getStatus(activeSensor, currentValue)

  const chartData = data.map(d => ({
    time: toTimeString(d.timestamp),
    value: d[activeSensor],
  }))

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 text-center">
        <div className="bg-card rounded-3xl p-8 border border-red-200 max-w-sm shadow-card">
          <h2 className="text-xl font-bold text-red-500 mb-2">Oops!</h2>
          <p className="text-base-content-muted mb-4">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-base-300 bg-base-100/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-lg font-bold tracking-tight">Smart Monitor</h1>
          <button 
            onClick={toggleTheme}
            className="p-2 rounded-full bg-base-200 text-base-content hover:scale-110 transition-transform"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 pb-4">
          <div className="flex gap-2">
            {Object.entries(SENSORS).map(([key, sensor]) => (
              <button
                key={key}
                onClick={() => setActiveSensor(key as SensorKey)}
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-medium transition-all ${
                  activeSensor === key
                    ? 'bg-base-200 text-base-content shadow-sm'
                    : 'text-base-content-muted hover:bg-base-200/50'
                }`}
              >
                <span>{sensor.icon}</span>
                <span>{sensor.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Combined Metric Card (Like reference) */}
        <div className="bg-card rounded-[2.5rem] border border-card p-8 shadow-card overflow-hidden relative">
          {/* Background Decorative Circle (Light/Dark) */}
          <div 
            className="absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-20"
            style={{ backgroundColor: color }}
          />

          <div className="relative z-10 flex flex-col items-center">
            <div className="flex items-center gap-2 text-base-content-muted mb-4">
              <span className="text-xl">{icon}</span>
              <span className="text-sm font-semibold uppercase tracking-widest">{label}</span>
            </div>

            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-7xl md:text-8xl font-black font-mono tracking-tighter">
                {currentValue.toFixed(1)}
              </span>
              <span className="text-xl font-bold text-base-content-muted">{unit}</span>
            </div>

            <div className={`px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${status.className} bg-base-200/50`}>
              {status.text}
            </div>
          </div>

          {/* Inline Progress Bar */}
          <div className="mt-10 h-2 w-full bg-base-200 rounded-full overflow-hidden">
            <div 
              className="h-full transition-all duration-1000 ease-out"
              style={{ 
                width: `${Math.min((currentValue / max) * 100, 100)}%`, 
                backgroundColor: color 
              }}
            />
          </div>
        </div>

        {/* Trend Chart */}
        <div className="bg-card rounded-[2.5rem] border border-card p-6 shadow-card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-sm font-bold text-base-content-muted uppercase tracking-widest">Trend</h2>
            <span className="text-[10px] text-base-content-muted bg-base-200 px-2 py-0.5 rounded-full">60 DATA</span>
          </div>
          <div className="h-64">
            <MetricChart data={chartData} color={color} unit={unit} />
          </div>
        </div>

        {/* Status Bar */}
        <div className="flex items-center justify-center gap-3 text-xs text-base-content-muted font-medium">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
          {connected ? 'SYSTEM ONLINE' : 'CONNECTING TO MQTT...'}
        </div>
      </main>
    </div>
  )
}
