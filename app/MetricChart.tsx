'use client'

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

interface MetricChartProps {
  data: Array<{ time: string; value: number }>
  color: string
  unit: string
}

export default function MetricChart({ data, color, unit }: MetricChartProps) {
  if (data.length === 0) {
    return <div className="h-full" />
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="2 2" stroke="var(--chart-grid)" vertical={false} horizontal={true} />
        <XAxis
          dataKey="time"
          stroke="transparent"
          tick={{ fill: 'transparent', fontSize: 0 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="transparent"
          tick={{ fill: 'transparent', fontSize: 0 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--chart-tooltip-bg)',
            border: '1px solid var(--chart-tooltip-border)',
            borderRadius: '8px',
            color: 'var(--chart-tooltip-text)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
            padding: '6px 10px',
            fontSize: '12px',
            fontFamily: 'inherit',
          }}
          labelStyle={{ color: 'var(--chart-axis)', fontSize: 11 }}
          formatter={(v: number) => [`${v.toFixed(1)}${unit}`, '']}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 5, strokeWidth: 2, stroke: color, fill: 'var(--base-100)' }}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
