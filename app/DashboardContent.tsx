'use client'

import { useEffect, useState } from 'react'
import { initializeApp, getApps, getApp } from 'firebase/app'
import { getFirestore, collection, onSnapshot, query, orderBy, limit, Timestamp } from 'firebase/firestore'
import dynamic from 'next/dynamic'
import { useTheme } from './ThemeProvider'
import Link from 'next/link'

const MetricChart = dynamic(() => import('./MetricChart').then(mod => mod.default), { ssr: false })
const HistoryPage = dynamic(() => import('./HistoryPage').then(mod => mod.HistoryPage), { ssr: false })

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

function toDateString(ts: SensorData['timestamp']): string {
  if (!ts) return ''
  if (ts instanceof Timestamp) return ts.toDate().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
  if (typeof ts === 'object' && 'seconds' in ts) return new Date(ts.seconds * 1000).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
  if (typeof ts === 'string') return new Date(ts).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
  return ''
}

// SVG Icons as components (cleaner than emojis)
const Icons = {
  Temp: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 9a4 4 0 0 0-2 7.5"/>
      <path d="M2.5 21a10 10 0 1 1 19 0"/>
    </svg>
  ),
  Humidity: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
    </svg>
  ),
  Device: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <path d="M8 21h8"/>
      <path d="M12 17v4"/>
    </svg>
  ),
  Database: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="9" ry="3"/>
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
    </svg>
  ),
  User: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  ),
  History: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <polyline points="12 6 12 12 16 14"/>
    </svg>
  ),
  Chevron: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6"/>
    </svg>
  ),
  Dot: () => (
    <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor">
      <circle cx="4" cy="4" r="4"/>
    </svg>
  ),
  Check: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  ),
  External: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
      <polyline points="15 3 21 3 21 9"/>
      <line x1="10" y1="14" x2="21" y2="3"/>
    </svg>
  ),
  Back: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6"/>
    </svg>
  ),
  Download: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  ),
  Refresh: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/>
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
    </svg>
  ),
  Filter: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
    </svg>
  ),
}

interface MetricCardProps {
  Icon: () => React.ReactNode
  label: string
  value: number
  unit: string
  color: string
  trend?: Array<{ time: string; value: number }>
  status?: string
  statusColor?: string
}

function MetricCard({ Icon, label, value, unit, color, trend, status, statusColor }: MetricCardProps) {
  return (
    <div className="bg-card rounded-2xl border border-card p-5 shadow-card relative overflow-hidden transition-all hover:shadow-lg animate-fade-in-up">
      <div className="absolute -top-3 -right-3 w-12 h-12 rounded-full blur-2xl opacity-10" style={{ backgroundColor: color }} />
      
      <div className="relative z-10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-base" style={{ color }}><Icon /></span>
            <span className="text-sm font-medium text-base-content-muted uppercase tracking-wide">{label}</span>
          </div>
          {status && (
            <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${statusColor} bg-base-200/50`}>
              {status}
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold font-mono tracking-tight text-base-content" style={{ color }}>
            {value.toFixed(1)}
          </span>
          <span className="text-sm font-medium text-base-content-muted">{unit}</span>
        </div>

        {trend && trend.length > 1 && (
          <div className="h-14 mt-1">
            <MetricChart data={trend} color={color} unit={unit} />
          </div>
        )}
      </div>
    </div>
  )
}

function DeviceCard({ Icon, title, description, status, statusColor, badge }: {
  Icon: () => React.ReactNode
  title: string
  description: string
  status: string
  statusColor: string
  badge?: string
}) {
  return (
    <div className="bg-base-200/50 rounded-xl p-4 flex items-center gap-3 transition-all hover:bg-base-200 animate-fade-in-up">
      <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${statusColor}20` }}>
        <span style={{ color: statusColor }}><Icon /></span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm text-base-content truncate">{title}</p>
        <p className="text-[11px] text-base-content-muted truncate">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        {badge && <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusColor} bg-base-200/50`}>{badge}</span>}
        <span className={`flex items-center gap-1 text-[11px] font-medium ${statusColor}`}>
          <Icons.Dot />
          {status}
        </span>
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
  
  const trendTlm = data.map(d => ({ time: toTimeString(d.timestamp), value: d.t_lm }))
  const trendTdht = data.map(d => ({ time: toTimeString(d.timestamp), value: d.t_dht }))
  const trendHum = data.map(d => ({ time: toTimeString(d.timestamp), value: d.hum }))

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

  const tempLmStatus = getTempStatus(latest?.t_lm ?? 0)
  const tempDhtStatus = getTempStatus(latest?.t_dht ?? 0)
  const humStatus = getHumStatus(latest?.hum ?? 0)

  const hour = new Date().getHours()
  const greeting = hour < 10 ? 'Selamat Pagi' : hour < 15 ? 'Selamat Siang' : hour < 18 ? 'Selamat Sore' : 'Selamat Malam'

  if (error) {
    return (
      <div className="min-h-screen bg-base-100 flex items-center justify-center p-4 text-center">
        <div className="bg-card rounded-3xl p-8 border border-red-200 max-w-sm shadow-card">
          <h2 className="text-xl font-semibold text-red-500 mb-2">Terjadi Kesalahan</h2>
          <p className="text-base-content-muted mb-4">{error}</p>
          <Link 
            href="/" 
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <Icons.Chevron />
            Coba Lagi
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-base-100 font-sans antialiased">
      {/* Header */}
      <header className="border-b border-base-300 bg-base-100/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-base-content">IoT Smart Monitor</h1>
            <p className="text-sm text-base-content-muted">{greeting}, Mogi</p>
          </div>
          <div className="flex items-center gap-2">
            <Link 
              href="/history"
              className="p-2 rounded-xl bg-base-200 text-base-content hover:bg-base-300 transition-colors"
              aria-label="Lihat Riwayat Data"
            >
              <Icons.History />
            </Link>
            <button 
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-base-200 text-base-content hover:bg-base-300 transition-colors"
              aria-label={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Status Bar */}
        <div className="flex items-center justify-between text-xs text-base-content-muted font-medium px-1">
          <span className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
            {connected ? 'TERHUBUNG' : 'MENYAMBUNGKAN...'}
          </span>
          <span>Terakhir: {latest ? new Date(
            latest.timestamp instanceof Timestamp ? latest.timestamp.toMillis() :
            typeof latest.timestamp === 'object' && 'seconds' in latest.timestamp ? latest.timestamp.seconds * 1000 :
            new Date(latest.timestamp as string).getTime()
          ).toLocaleTimeString('id-ID') : '—'}</span>
        </div>

        {/* Sensor Grid - 3 Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Suhu LM35 */}
          <MetricCard
            Icon={Icons.Temp}
            label="Suhu LM35"
            value={latest?.t_lm ?? 0}
            unit="°C"
            color="var(--accent-warm)"
            trend={trendTlm}
            status={tempLmStatus.text}
            statusColor={tempLmStatus.color}
          />

          {/* Suhu DHT22 */}
          <MetricCard
            Icon={Icons.Temp}
            label="Suhu DHT22"
            value={latest?.t_dht ?? 0}
            unit="°C"
            color="var(--accent-cool)"
            trend={trendTdht}
            status={tempDhtStatus.text}
            statusColor={tempDhtStatus.color}
          />

          {/* Kelembaban DHT22 */}
          <MetricCard
            Icon={Icons.Humidity}
            label="Kelembaban DHT22"
            value={latest?.hum ?? 0}
            unit="%"
            color="var(--accent-green)"
            trend={trendHum}
            status={humStatus.text}
            statusColor={humStatus.color}
          />
        </div>

        {/* Devices Section */}
        <section className="bg-card rounded-2xl border border-card p-5 shadow-card animate-fade-in-up">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-base-content-muted uppercase tracking-wider flex items-center gap-2">
              <span className="w-5 h-5 rounded-lg bg-primary/15 flex items-center justify-center text-primary"><Icons.Device /></span>
              Perangkat & Koneksi
            </h2>
            <Link 
              href="/history"
              className="text-sm font-medium text-primary hover:underline flex items-center gap-1"
            >
              Lihat Riwayat
              <Icons.External />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <DeviceCard
              Icon={Icons.Device}
              title="ATmega328P + ESP32"
              description="Mikrokontroler utama & modul WiFi"
              status="Aktif"
              statusColor="var(--accent-warm)"
              badge="MCU"
            />
            <DeviceCard
              Icon={Icons.Database}
              title="Firebase Realtime Database"
              description="Penyimpanan & sinkronisasi data realtime"
              status={connected ? 'Tersambung' : 'Terputus'}
              statusColor={connected ? 'var(--accent-green)' : 'var(--accent-warm)'}
              badge="DB"
            />
          </div>
        </section>

        {/* Members Section */}
        <section className="bg-card rounded-2xl border border-card p-5 shadow-card animate-fade-in-up">
          <h2 className="text-sm font-semibold text-base-content-muted uppercase tracking-wider mb-4 flex items-center gap-2">
            <span className="w-5 h-5 rounded-lg bg-secondary/15 flex items-center justify-center text-secondary"><Icons.User /></span>
            Anggota Tim
          </h2>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center text-primary font-semibold text-sm">M</div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-base-content truncate">Mogi Al Hakim</p>
              <p className="text-[11px] text-base-content-muted truncate">Owner • Akses Penuh</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-green-500 bg-green-500/10">Online</span>
              <span className="w-2 h-2 rounded-full bg-green-500" />
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
