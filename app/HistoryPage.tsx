'use client'

import { useEffect, useState } from 'react'
import { initializeApp, getApps, getApp } from 'firebase/app'
import { getFirestore, collection, onSnapshot, query, orderBy, limit, Timestamp } from 'firebase/firestore'
import Link from 'next/link'
import { useTheme } from './ThemeProvider'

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
  if (ts instanceof Timestamp) return ts.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  if (typeof ts === 'object' && 'seconds' in ts) return new Date(ts.seconds * 1000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  if (typeof ts === 'string') return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  return ''
}

function toDateString(ts: SensorData['timestamp']): string {
  if (!ts) return ''
  if (ts instanceof Timestamp) return ts.toDate().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  if (typeof ts === 'object' && 'seconds' in ts) return new Date(ts.seconds * 1000).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  if (typeof ts === 'string') return new Date(ts).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return ''
}

const Icons = {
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
  Chevron: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6"/>
    </svg>
  ),
}

export function HistoryPage() {
  const { theme } = useTheme()
  const [data, setData] = useState<SensorData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterDate, setFilterDate] = useState<string>('')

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
      setLoading(false)
      return
    }

    const db = getFirestore(app)
    const q = query(collection(db, 'sensor_log'), orderBy('timestamp', 'desc'), limit(200))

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
          setError(null)
          setLoading(false)
        } catch (e) {
          setError('Data parse error: ' + (e as Error).message)
          setLoading(false)
        }
      },
      (err) => {
        setError('Firestore error: ' + err.message)
        setLoading(false)
      }
    )

    return () => unsub()
  }, [])

  const filteredData = filterDate 
    ? data.filter(d => {
        const date = new Date(
          d.timestamp instanceof Timestamp ? d.timestamp.toMillis() :
          typeof d.timestamp === 'object' && 'seconds' in d.timestamp ? d.timestamp.seconds * 1000 :
          new Date(d.timestamp as string).getTime()
        )
        return date.toISOString().split('T')[0] === filterDate
      })
    : data

  const groupedData = filteredData.reduce((acc, item) => {
    const date = new Date(
      item.timestamp instanceof Timestamp ? item.timestamp.toMillis() :
      typeof item.timestamp === 'object' && 'seconds' in item.timestamp ? item.timestamp.seconds * 1000 :
      new Date(item.timestamp as string).getTime()
    ).toISOString().split('T')[0]
    if (!acc[date]) acc[date] = []
    acc[date].push(item)
    return acc
  }, {} as Record<string, SensorData[]>)

  const sortedDates = Object.keys(groupedData).sort((a, b) => new Date(b).getTime() - new Date(a).getTime())

  const exportCSV = () => {
    const headers = ['Tanggal', 'Waktu', 'Suhu LM35 (°C)', 'Suhu DHT22 (°C)', 'Kelembaban (%)']
    const rows = filteredData.map(d => [
      toDateString(d.timestamp).split(',')[0],
      toTimeString(d.timestamp),
      d.t_lm.toFixed(1),
      d.t_dht.toFixed(1),
      d.hum.toFixed(1),
    ])
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `sensor-log-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-base-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-base-content-muted">Memuat riwayat...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-base-100 flex items-center justify-center p-4">
        <div className="bg-card rounded-2xl p-8 border border-red-200 max-w-sm shadow-card text-center">
          <h2 className="text-lg font-semibold text-red-500 mb-2">Gagal Memuat</h2>
          <p className="text-base-content-muted mb-4">{error}</p>
          <Link href="/" className="text-sm font-medium text-primary hover:underline">← Kembali ke Dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-base-100 font-sans antialiased">
      {/* Header */}
      <header className="border-b border-base-300 bg-base-100/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <Link 
            href="/" 
            className="p-2 rounded-xl bg-base-200 text-base-content hover:bg-base-300 transition-colors flex-shrink-0"
            aria-label="Kembali ke Dashboard"
          >
            <Icons.Back />
          </Link>
          <div className="flex-1 text-center">
            <h1 className="text-lg font-semibold tracking-tight text-base-content">Riwayat Sensor</h1>
            <p className="text-sm text-base-content-muted">{filteredData.length} data • {sortedDates.length} hari</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button 
              onClick={exportCSV}
              className="p-2 rounded-xl bg-base-200 text-base-content hover:bg-base-300 transition-colors"
              aria-label="Ekspor CSV"
            >
              <Icons.Download />
            </button>
            <button 
              onClick={() => window.location.reload()}
              className="p-2 rounded-xl bg-base-200 text-base-content hover:bg-base-300 transition-colors"
              aria-label="Refresh"
            >
              <Icons.Refresh />
            </button>
          </div>
        </div>

        {/* Date Filter */}
        <div className="max-w-4xl mx-auto px-4 pb-4">
          <div className="flex items-center gap-3">
            <label htmlFor="date-filter" className="text-sm font-medium text-base-content-muted">Filter Tanggal:</label>
            <input
              id="date-filter"
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="flex-1 max-w-xs px-3 py-2 rounded-xl bg-base-200 border border-card text-base-content focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
            {filterDate && (
              <button
                onClick={() => setFilterDate('')}
                className="px-3 py-2 rounded-xl bg-base-200 text-base-content-muted hover:text-base-content hover:bg-base-300 transition-colors text-sm font-medium"
              >
                Hapus Filter
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {filteredData.length === 0 ? (
          <div className="text-center py-16 text-base-content-muted">
            <span className="mx-auto mb-4 opacity-50 inline-block" style={{ width: 48, height: 48 }}><Icons.Filter /></span>
            <p className="text-lg font-medium">Belum ada data</p>
            <p className="text-sm mt-1">Data sensor akan muncul di sini setelah perangkat mengirim pembacaan pertama</p>
          </div>
        ) : (
          <div className="space-y-6">
            {sortedDates.map(date => {
              const dayData = groupedData[date]
              const firstItem = dayData[0]
              const lastItem = dayData[dayData.length - 1]
              
              const avgTlm = dayData.reduce((sum, d) => sum + d.t_lm, 0) / dayData.length
              const avgTdht = dayData.reduce((sum, d) => sum + d.t_dht, 0) / dayData.length
              const avgHum = dayData.reduce((sum, d) => sum + d.hum, 0) / dayData.length
              const minTlm = Math.min(...dayData.map(d => d.t_lm))
              const maxTlm = Math.max(...dayData.map(d => d.t_lm))
              const minHum = Math.min(...dayData.map(d => d.hum))
              const maxHum = Math.max(...dayData.map(d => d.hum))

              return (
                <section key={date} className="bg-card rounded-2xl border border-card shadow-card overflow-hidden animate-fade-in-up">
                  {/* Date Header */}
                  <div className="bg-base-200/50 px-5 py-4 border-b border-card">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <p className="font-semibold text-base-content">{new Date(date + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
                        <p className="text-sm text-base-content-muted">{dayData.length} pembacaan • {toTimeString(firstItem.timestamp)} - {toTimeString(lastItem.timestamp)}</p>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-base-content-muted">
                        <span>🌡️ {minTlm.toFixed(1)}° - {maxTlm.toFixed(1)}°C</span>
                        <span>💧 {minHum.toFixed(1)}% - {maxHum.toFixed(1)}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Daily Summary Cards */}
                  <div className="p-5 grid grid-cols-3 gap-3 border-b border-card">
                    <div className="text-center p-3 rounded-xl bg-base-200/50">
                      <p className="text-[10px] font-semibold text-base-content-muted uppercase tracking-wide">Rata-rata LM35</p>
                      <p className="text-xl font-bold font-mono text-base-content" style={{ color: 'var(--accent-warm)' }}>{avgTlm.toFixed(1)}°C</p>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-base-200/50">
                      <p className="text-[10px] font-semibold text-base-content-muted uppercase tracking-wide">Rata-rata DHT22</p>
                      <p className="text-xl font-bold font-mono text-base-content" style={{ color: 'var(--accent-cool)' }}>{avgTdht.toFixed(1)}°C</p>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-base-200/50">
                      <p className="text-[10px] font-semibold text-base-content-muted uppercase tracking-wide">Rata-rata Kelembaban</p>
                      <p className="text-xl font-bold font-mono text-base-content" style={{ color: 'var(--accent-green)' }}>{avgHum.toFixed(1)}%</p>
                    </div>
                  </div>

                  {/* Data Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-base-200/50 text-left text-[10px] font-semibold text-base-content-muted uppercase tracking-wider">
                          <th className="px-4 py-3">Waktu</th>
                          <th className="px-4 py-3">LM35 (°C)</th>
                          <th className="px-4 py-3">DHT22 (°C)</th>
                          <th className="px-4 py-3">Kelembaban (%)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dayData.slice().reverse().map((item, idx) => (
                          <tr key={`${date}-${idx}`} className="border-t border-base-300/50 hover:bg-base-200/30 transition-colors">
                            <td className="px-4 py-2.5 font-mono text-base-content-muted">{toTimeString(item.timestamp)}</td>
                            <td className="px-4 py-2.5 font-mono font-medium text-base-content" style={{ color: 'var(--accent-warm)' }}>{item.t_lm.toFixed(1)}</td>
                            <td className="px-4 py-2.5 font-mono font-medium text-base-content" style={{ color: 'var(--accent-cool)' }}>{item.t_dht.toFixed(1)}</td>
                            <td className="px-4 py-2.5 font-mono font-medium text-base-content" style={{ color: 'var(--accent-green)' }}>{item.hum.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
