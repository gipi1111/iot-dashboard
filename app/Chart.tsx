'use client'

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

interface ChartProps {
  data: Array<{ time: string; LM35: number; DHT22: number; Kelembapan: number }>
}

export default function Chart({ data }: ChartProps) {
  if (data.length === 0) {
    return (
      <div className="h-80 flex items-center justify-center text-slate-500">
        <p>Belum ada data untuk grafik</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis dataKey="time" stroke="#64748b" fontSize={11} tick={{ fill: '#94a3b8' }} />
        <YAxis yAxisId="left" stroke="#64748b" fontSize={11} tick={{ fill: '#94a3b8' }} unit="°C" />
        <YAxis yAxisId="right" orientation="right" stroke="#3b82f6" fontSize={11} tick={{ fill: '#60a5fa' }} unit="%" />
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
        <Line yAxisId="left" type="monotone" dataKey="LM35" stroke="#ff8c42" strokeWidth={2} dot={false} activeDot={{ r: 6 }} />
        <Line yAxisId="left" type="monotone" dataKey="DHT22" stroke="#00d4ff" strokeWidth={2} dot={false} activeDot={{ r: 6 }} />
        <Line yAxisId="right" type="monotone" dataKey="Kelembapan" stroke="#3b82f6" strokeWidth={2} dot={false} activeDot={{ r: 6 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}
