'use client'

import dynamic from 'next/dynamic'
import { ThemeProvider } from '../ThemeProvider'

const HistoryContent = dynamic(
  () => import('../HistoryPage').then(mod => mod.HistoryPage),
  { ssr: false }
)

export default function HistoryPage() {
  return (
    <ThemeProvider>
      <HistoryContent />
    </ThemeProvider>
  )
}
