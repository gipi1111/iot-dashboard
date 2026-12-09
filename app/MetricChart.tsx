'use client'

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

interface MetricChartProps {
  data: Array<{ time: string; value: number }>
  color: string
  unit: string
}

export default function MetricChart({ data, color, unit }: MetricChartProps) {
  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-base-content-muted">
        <p className="text-sm">Belum ada data</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid 
          strokeDasharray="3 3" 
          stroke="var(--chart-grid)" 
          vertical={false}
          horizontal={true}
        />
        <XAxis
          dataKey="time"
          stroke="transparent"
          tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="transparent"
          tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `${v}${unit}`}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--chart-tooltip-bg)',
            border: '1px solid var(--chart-tooltip-border)',
            borderRadius: '8px',
            color: 'var(--chart-tooltip-text)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
          }}
          labelStyle={{ color: 'var(--chart-axis)' }}
          formatter={(v: number) => [`${v.toFixed(1)}${unit}`, '']}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={3}
          dot={false}
          activeDot={{ r: 6, strokeWidth: 2, stroke: color, fill: 'var(--base-100)' }}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
