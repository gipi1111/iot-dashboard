'use client'

import { useEffect, useState } from 'react'
import { initializeApp, getApps, getApp } from 'firebase/app'
import { getFirestore, collection, onSnapshot, query, orderBy, limit, Timestamp } from 'firebase/firestore'
import dynamic from 'next/dynamic'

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
  t_lm: { label: 'Suhu LM35', unit: '°C', color: '#ff8c42', icon: '🌡️', max: 50 },
  t_dht: { label: 'Suhu DHT22', unit: '°C', color: '#00d4ff', icon: '🌡️', max: 50 },
  hum: { label: 'Kelembapan', unit: '%', color: '#3b82f6', icon: '💧', max: 100 },
}

function getStatus(key: SensorKey, value: number): { text: string; className: string } {
  const { max } = SENSORS[key]
  if (key === 'hum') {
    if (value < 30) return { text: 'Kering', className: 'text-amber-400' }
    if (value > 70) return { text: 'Lembap', className: 'text-blue-400' }
    return { text: 'Normal', className: 'text-green-400' }
  }
  if (value > max * 0.8) return { text: 'Tinggi', className: 'text-red-400' }
  if (value < max * 0.3) return { text: 'Rendah', className: 'text-blue-400' }
  return { text: 'Normal', className: 'text-green-400' }
}

function toTimeString(ts: SensorData['timestamp']): string {
  if (!ts) return ''
  if (ts instanceof Timestamp) return ts.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  if (typeof ts === 'object' && 'seconds' in ts) return new Date(ts.seconds * 1000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  if (typeof ts === 'string') return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  return ''
}

export default function Dashboard() {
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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 rounded-2xl p-8 border border-red-500/30 max-w-md text-center">
          <div className="text-4xl mb-2">⚠️</div>
          <h2 className="text-xl font-bold text-red-400 mb-2">Error Dashboard</h2>
          <p className="text-slate-300 mb-4">{error}</p>
          <p className="text-sm text-slate-500">Cek Firebase config & Firestore rules</p>
        </div>
      </div>
    )
  }

  const progress = Math.min(Math.max((currentValue / max) * 100, 0), 100)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold tracking-tight">IoT Smart Monitor</h1>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
            <span className="text-xs text-slate-500">{connected ? 'Live' : 'Menunggu...'}</span>
          </div>
        </div>

        {/* Sensor Tabs */}
        <div className="px-4 pb-4">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {Object.entries(SENSORS).map(([key, sensor]) => (
              <button
                key={key}
                onClick={() => setActiveSensor(key as SensorKey)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                  activeSensor === key
                    ? `bg-[${sensor.color}]/20 text-[${sensor.color}] border border-[${sensor.color}]/30`
                    : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>{sensor.icon}</span>
                <span>{sensor.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {/* Metric Card */}
        <div className="bg-slate-900/50 rounded-3xl border border-slate-800 p-8 mb-6">
          <div className="flex items-baseline justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{icon}</span>
              <span className="text-slate-400 text-sm font-medium">{label}</span>
            </div>
            <span className={`text-xs font-medium px-2 py-1 rounded-full bg-slate-800 ${status.className}`}>
              {status.text}
            </span>
          </div>

          <div className="relative">
            {/* Progress Ring Background */}
            <svg className="w-40 h-40 mx-auto -rotate-90" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="#1e293b"
                strokeWidth="8"
              />
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke={color}
                strokeWidth="8"
                strokeDasharray={`${progress * 3.14}, 314`}
                strokeLinecap="round"
                className="transition-all duration-500"
                style={{ filter: `drop-shadow(0 0 8px ${color})` }}
              />
            </svg>

            {/* Center Value */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-6xl md:text-7xl font-bold font-mono tabular-nums text-white">
                {currentValue.toFixed(1)}
              </span>
              <span className="text-slate-500 text-sm mt-1">{unit}</span>
            </div>
          </div>
        </div>

        {/* Trend Chart */}
        <div className="bg-slate-900/50 rounded-3xl border border-slate-800 p-6">
          <h2 className="text-sm font-medium text-slate-400 mb-4 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
            Tren {label} (60 data terakhir)
          </h2>
          <div className="h-64">
            <MetricChart data={chartData} color={color} unit={unit} />
          </div>
        </div>

        {/* Footer Info */}
        <div className="mt-6 text-center text-xs text-slate-600">
          {latest && (
            <>
              Update: {new Date(
                latest.timestamp instanceof Timestamp ? latest.timestamp.toMillis() :
                typeof latest.timestamp === 'object' && 'seconds' in latest.timestamp ? latest.timestamp.seconds * 1000 :
                new Date(latest.timestamp as string).getTime()
              ).toLocaleTimeString('id-ID')}
              {' | '}
              Tiap 3 detik
            </>
          )}
        </div>
      </main>
    </div>
  )
}
