'use client'

import dynamic from 'next/dynamic'

const DashboardContent = dynamic(
  () => import('./DashboardContent').then(mod => mod.DashboardContent),
  { ssr: false }
)

export default function Dashboard() {
  return (
    <div className="min-h-screen bg-base-100">
      <DashboardContent />
    </div>
  )
}
