'use client'

import { useEffect, useState } from 'react'
import { initializeApp, getApps, getApp } from 'firebase/app'
import { getFirestore, collection, onSnapshot, query, orderBy, limit, Timestamp } from 'firebase/firestore'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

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

export default function Dashboard() {
  const [data, setData] = useState<SensorData[]>([])
  const [latest, setLatest] = useState<SensorData | null>(null)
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
          if (docs.length > 0) {
            setLatest(docs[0])
            setConnected(true)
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

    return () => unsub()
  }, [])

  const toTimeString = (ts: SensorData['timestamp']): string => {
    if (!ts) return ''
    if (ts instanceof Timestamp) return ts.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    if (typeof ts === 'object' && 'seconds' in ts) return new Date(ts.seconds * 1000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    if (typeof ts === 'string') return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    return ''
  }

  const toDateString = (ts: SensorData['timestamp']): string => {
    if (!ts) return ''
    if (ts instanceof Timestamp) return ts.toDate().toLocaleString('id-ID')
    if (typeof ts === 'object' && 'seconds' in ts) return new Date(ts.seconds * 1000).toLocaleString('id-ID')
    if (typeof ts === 'string') return new Date(ts).toLocaleString('id-ID')
    return ''
  }

  const chartData = data.map(d => ({
    time: toTimeString(d.timestamp),
    'LM35': d.t_lm,
    'DHT22': d.t_dht,
    'Kelembapan': d.hum,
  }))

  if (error) {
    return (
      <div className="min-h-screen bg-dark-900 p-4 md:p-6 flex items-center justify-center">
        <div className="bg-dark-800 rounded-xl p-6 border border-red-500/30 max-w-md text-center">
          <h2 className="text-xl font-bold text-red-400 mb-2">Error Dashboard</h2>
          <p className="text-slate-300 mb-4">{error}</p>
          <p className="text-sm text-slate-500">Pastikan Firebase config benar & Firestore rules allow read</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-900 p-4 md:p-6">
      <header className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-accent-cyan to-accent-orange bg-clip-text text-transparent">
          IoT Smart Monitor
        </h1>
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full ${connected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
          <span className="text-sm text-slate-400">{connected ? 'Terhubung' : 'Menunggu data...'}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <SensorCard
          label="Suhu LM35"
          value={latest?.t_lm ? latest.t_lm.toFixed(1) : '--'}
          unit="°C"
          color="accent-orange"
          icon="🌡️"
        />
        <SensorCard
          label="Suhu DHT22"
          value={latest?.t_dht ? latest.t_dht.toFixed(1) : '--'}
          unit="°C"
          color="accent-cyan"
          icon="🌡️"
        />
        <SensorCard
          label="Kelembapan"
          value={latest?.hum ? latest.hum.toFixed(1) : '--'}
          unit="%"
          color="blue"
          icon="💧"
        />
      </div>

      <div className="bg-dark-800 rounded-xl p-4 md:p-6 border border-dark-700">
        <h2 className="text-lg font-semibold mb-4">Grafik Real-time (60 data terakhir)</h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData.length ? chartData : [{ time: '', LM35: 0, DHT22: 0, Kelembapan: 0 }]} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} tick={{ fill: '#94a3b8' }} />
              <YAxis stroke="#64748b" fontSize={11} tick={{ fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#e2e8f0',
                }}
                labelStyle={{ color: '#94a3b8' }}
              />
              <Legend />
              <Line type="monotone" dataKey="LM35" stroke="#ff8c42" strokeWidth={2} dot={false} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="DHT22" stroke="#00d4ff" strokeWidth={2} dot={false} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="Kelembapan" stroke="#3b82f6" strokeWidth={2} dot={false} activeDot={{ r: 6 }} yAxisId="right" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-6 bg-dark-800 rounded-xl p-4 border border-dark-700">
        <h2 className="text-lg font-semibold mb-3">Data Terbaru</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-dark-700">
                <th className="pb-2 pr-4">Waktu</th>
                <th className="pb-2 pr-4">LM35 (°C)</th>
                <th className="pb-2 pr-4">DHT22 (°C)</th>
                <th className="pb-2 pr-4">Kelembapan (%)</th>
              </tr>
            </thead>
            <tbody>
              {data.slice(-10).reverse().map((d, i) => (
                <tr key={i} className="border-b border-dark-700/50 last:border-0">
                  <td className="py-2 pr-4 text-slate-400">{toDateString(d.timestamp)}</td>
                  <td className="py-2 pr-4 text-accent-orange font-mono">{d.t_lm.toFixed(1)}</td>
                  <td className="py-2 pr-4 text-accent-cyan font-mono">{d.t_dht.toFixed(1)}</td>
                  <td className="py-2 pr-4 text-blue-400 font-mono">{d.hum.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function SensorCard({ label, value, unit, color, icon }: {
  label: string
  value: string
  unit: string
  color: string
  icon: string
}) {
  const colorMap: Record<string, string> = {
    'accent-orange': 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    'accent-cyan': 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    'blue': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  }

  return (
    <div className={`bg-dark-800 rounded-xl p-5 border ${colorMap[color] || colorMap['accent-cyan']}`}>
      <div className="flex items-center gap-2 text-sm text-slate-400 mb-2">
        <span>{icon}</span>
        <span>{label}</span>
      </div>
      <div className="flex items-end gap-1">
        <span className="text-3xl md:text-4xl font-bold font-mono">{value}</span>
        <span className="text-sm text-slate-500 mb-1">{unit}</span>
      </div>
    </div>
  )
}
