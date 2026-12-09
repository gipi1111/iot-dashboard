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

function getTimestampMs(ts: SensorData['timestamp']): number {
  if (!ts) return 0
  if (ts instanceof Timestamp) return ts.toMillis()
  if (typeof ts === 'object' && 'seconds' in ts) return ts.seconds * 1000
  if (typeof ts === 'string') return new Date(ts).getTime()
  return 0
}

const Icons = {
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
  External: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
      <polyline points="15 3 21 3 21 9"/>
      <line x1="10" y1="14" x2="21" y2="3"/>
    </svg>
  ),
}

interface MetricCardProps {
  label: string
  value: number
  unit: string
  color: string
  trend?: Array<{ time: string; value: number }>
  status?: string
  statusColor?: string
}

function MetricCard({ label, value, unit, color, trend, status, statusColor }: MetricCardProps) {
  return (
    <div className="bg-card rounded-2xl border border-card p-5 shadow-card relative overflow-hidden transition-all hover:shadow-lg animate-fade-in-up">
      <div className="absolute -top-3 -right-3 w-12 h-12 rounded-full blur-2xl opacity-10" style={{ backgroundColor: color }} />
      
      <div className="relative z-10 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-base-content-muted uppercase tracking-wide">{label}</span>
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

function DeviceCard({ title, description, status, statusColor, badge, lastSeen }: {
  title: string
  description: string
  status: string
  statusColor: string
  badge?: string
  lastSeen?: string
}) {
  return (
    <div className="bg-base-200/50 rounded-xl p-4 flex items-center justify-between transition-all hover:bg-base-200 animate-fade-in-up">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm text-base-content truncate">{title}</p>
        <p className="text-[11px] text-base-content-muted truncate">{description}</p>
        {lastSeen && <p className="text-[10px] text-base-content-muted mt-1">Terakhir: {lastSeen}</p>}
      </div>
      <div className="flex items-center gap-3">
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
  const [lastDataTime, setLastDataTime] = useState<number>(0)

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
          const reversed = docs.reverse()
          setData(reversed)
          if (reversed.length > 0) {
            setConnected(true)
            setLastDataTime(getTimestampMs(reversed[reversed.length - 1].timestamp))
          }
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

    // Check data freshness every 5 seconds
    const freshnessInterval = setInterval(() => {
      const now = Date.now()
      const stale = now - lastDataTime > 15000 // 15 seconds no data = offline
      if (stale && connected) {
        setConnected(false)
      }
    }, 5000)

    return () => {
      unsub()
      clearInterval(freshnessInterval)
    }
  }, [lastDataTime])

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

  // Device status based on actual data freshness
  const mcuOnline = connected && lastDataTime > 0
  const mcuStatus = mcuOnline ? 'Online' : 'Offline'
  const mcuStatusColor = mcuOnline ? 'text-green-500' : 'text-red-500'
  const mcuLastSeen = lastDataTime > 0 ? new Date(lastDataTime).toLocaleTimeString('id-ID') : 'Belum pernah'

  const firebaseStatus = connected ? 'Tersambung' : 'Terputus'
  const firebaseStatusColor = connected ? 'text-green-500' : 'text-red-500'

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
            <h2 className="text-sm font-semibold text-base-content-muted uppercase tracking-wider">Perangkat & Koneksi</h2>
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
              title="ATmega328P + ESP32"
              description="Mikrokontroler utama & modul WiFi"
              status={mcuStatus}
              statusColor={mcuStatusColor}
              badge="MCU"
              lastSeen={mcuLastSeen}
            />
            <DeviceCard
              title="Firebase Realtime Database"
              description="Penyimpanan & sinkronisasi data realtime"
              status={firebaseStatus}
              statusColor={firebaseStatusColor}
              badge="DB"
            />
          </div>
        </section>

        {/* Members Section */}
        <section className="bg-card rounded-2xl border border-card p-5 shadow-card animate-fade-in-up">
          <h2 className="text-sm font-semibold text-base-content-muted uppercase tracking-wider mb-4">Anggota Tim</h2>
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
