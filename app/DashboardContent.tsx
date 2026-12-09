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

function toTimeString(ts: SensorData['timestamp']): string {
  if (!ts) return ''
  if (ts instanceof Timestamp) return ts.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  if (typeof ts === 'object' && 'seconds' in ts) return new Date(ts.seconds * 1000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  if (typeof ts === 'string') return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  return ''
}

interface MetricCardProps {
  icon: string
  label: string
  value: number
  unit: string
  color: string
  trend?: Array<{ time: string; value: number }>
  status?: string
  statusColor?: string
}

function MetricCard({ icon, label, value, unit, color, trend, status, statusColor }: MetricCardProps) {
  return (
    <div className="bg-card rounded-2xl border border-card p-5 shadow-card relative overflow-hidden">
      {/* Decorative accent */}
      <div className="absolute -top-4 -right-4 w-16 h-16 rounded-full blur-2xl opacity-15" style={{ backgroundColor: color }} />
      
      <div className="relative z-10 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">{icon}</span>
            <span className="text-sm font-semibold text-base-content-muted uppercase tracking-wide">{label}</span>
          </div>
          {status && (
            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${statusColor} bg-base-200/50`}>
              {status}
            </span>
          )}
        </div>

        {/* Value */}
        <div className="flex items-baseline gap-1">
          <span className="text-4xl font-black font-mono tracking-tight" style={{ color }}>
            {value.toFixed(1)}
          </span>
          <span className="text-base font-medium text-base-content-muted">{unit}</span>
        </div>

        {/* Mini Trend */}
        {trend && trend.length > 1 && (
          <div className="h-16 mt-2">
            <MetricChart data={trend} color={color} unit={unit} />
          </div>
        )}
      </div>
    </div>
  )
}

export function DashboardContent() {
  const { theme, toggleTheme } = useTheme()
  const [data, setData] = useState<SensorData[]>([])
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
  
  // Prepare trend data for each sensor
  const trendTlm = data.map(d => ({ time: toTimeString(d.timestamp), value: d.t_lm }))
  const trendTdht = data.map(d => ({ time: toTimeString(d.timestamp), value: d.t_dht }))
  const trendHum = data.map(d => ({ time: toTimeString(d.timestamp), value: d.hum }))

  // Status logic
  const getTempStatus = (val: number) => {
    if (val > 35) return { text: 'PANAS', color: 'text-red-500' }
    if (val < 20) return { text: 'DINGIN', color: 'text-blue-500' }
    return { text: 'NORMAL', color: 'text-green-500' }
  }
  const getHumStatus = (val: number) => {
    if (val > 70) return { text: 'LEMBAP', color: 'text-blue-500' }
    if (val < 30) return { text: 'KERING', color: 'text-amber-500' }
    return { text: 'NORMAL', color: 'text-green-500' }
  }

  const tempStatus = getTempStatus(latest?.t_lm ?? 0)
  const humStatus = getHumStatus(latest?.hum ?? 0)

  // Greeting based on time
  const hour = new Date().getHours()
  const greeting = hour < 10 ? 'Selamat Pagi' : hour < 15 ? 'Selamat Siang' : hour < 18 ? 'Selamat Sore' : 'Selamat Malam'

  if (error) {
    return (
      <div className="min-h-screen bg-base-100 flex items-center justify-center p-4 text-center">
        <div className="bg-card rounded-3xl p-8 border border-red-200 max-w-sm shadow-card">
          <h2 className="text-xl font-bold text-red-500 mb-2">Oops!</h2>
          <p className="text-base-content-muted mb-4">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-base-100">
      {/* Header */}
      <header className="border-b border-base-300 bg-base-100/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight">Smart Monitor</h1>
            <p className="text-xs text-base-content-muted">{greeting}, Mogi 👋</p>
          </div>
          <button 
            onClick={toggleTheme}
            className="p-2 rounded-full bg-base-200 text-base-content hover:scale-110 transition-transform"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Status Bar */}
        <div className="flex items-center justify-between text-xs text-base-content-muted font-medium px-1">
          <span className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
            {connected ? 'ONLINE' : 'CONNECTING...'}
          </span>
          <span>Update: {latest ? new Date(
            latest.timestamp instanceof Timestamp ? latest.timestamp.toMillis() :
            typeof latest.timestamp === 'object' && 'seconds' in latest.timestamp ? latest.timestamp.seconds * 1000 :
            new Date(latest.timestamp as string).getTime()
          ).toLocaleTimeString('id-ID') : '—'}</span>
        </div>

        {/* Main Grid - 2 Column */}
        <div className="grid grid-cols-2 gap-4">
          {/* Suhu LM35 (Indoor) */}
          <MetricCard
            icon="🌡️"
            label="Suhu Indoor"
            value={latest?.t_lm ?? 0}
            unit="°C"
            color="var(--accent-warm)"
            trend={trendTlm}
            status={tempStatus.text}
            statusColor={tempStatus.color}
          />

          {/* Suhu DHT22 (Outdoor) */}
          <MetricCard
            icon="🌤️"
            label="Suhu Outdoor"
            value={latest?.t_dht ?? 0}
            unit="°C"
            color="var(--accent-cool)"
            trend={trendTdht}
            status={tempStatus.text}
            statusColor={tempStatus.color}
          />

          {/* Kelembapan */}
          <MetricCard
            icon="💧"
            label="Kelembapan"
            value={latest?.hum ?? 0}
            unit="%"
            color="var(--accent-green)"
            trend={trendHum}
            status={humStatus.text}
            statusColor={humStatus.color}
          />

          {/* Light Intensity (simulated dari suhu diff) */}
          <MetricCard
            icon="☀️"
            label="Cahaya"
            value={Math.max(0, Math.min(100, (latest?.t_lm ?? 25) * 2))}
            unit="%"
            color="var(--accent-warm)"
            trend={trendTlm.map(t => ({ time: t.time, value: Math.max(0, Math.min(100, t.value * 2)) }))}
            status="AUTO"
            statusColor="text-purple-500"
          />
        </div>

        {/* Devices Section */}
        <div className="bg-card rounded-2xl border border-card p-4 shadow-card">
          <h2 className="text-sm font-bold text-base-content-muted uppercase tracking-widest mb-4 flex items-center gap-2">
            <span className="w-5 h-5 rounded-lg bg-primary/20 flex items-center justify-center text-primary text-xs">📱</span>
            My Devices
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-base-200/50 rounded-xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center text-primary text-xl">🌡️</div>
              <div>
                <p className="font-medium text-sm">ATmega328P + ESP32</p>
                <p className="text-[11px] text-base-content-muted">Sensor: LM35, DHT22</p>
              </div>
            </div>
            <div className="bg-base-200/50 rounded-xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center text-green-500 text-xl">☁️</div>
              <div>
                <p className="font-medium text-sm">Firebase Realtime</p>
                <p className="text-[11px] text-base-content-muted">{connected ? 'Terhubung' : 'Menghubungkan...'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Members Section (Placeholder) */}
        <div className="bg-card rounded-2xl border border-card p-4 shadow-card">
          <h2 className="text-sm font-bold text-base-content-muted uppercase tracking-widest mb-4 flex items-center gap-2">
            <span className="w-5 h-5 rounded-lg bg-secondary/20 flex items-center justify-center text-secondary text-xs">👥</span>
            Members
          </h2>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">M</div>
            <div>
              <p className="font-medium text-sm">Mogi (Owner)</p>
              <p className="text-[11px] text-base-content-muted">Admin • Akses penuh</p>
            </div>
            <div className="ml-auto text-[10px] text-green-500 font-bold bg-green-500/10 px-2 py-1 rounded-full">Online</div>
          </div>
        </div>
      </main>
    </div>
  )
}
