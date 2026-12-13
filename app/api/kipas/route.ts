import { NextRequest, NextResponse } from 'next/server'
import { getAdminDb } from '@/lib/firebase-admin'
import { cekSesi } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const MODE = ['auto', 'on', 'off']

// GET sengaja terbuka: ESP32 membaca mode kipas tanpa login
export async function GET() {
  try {
    const doc = await getAdminDb().collection('control').doc('kipas').get()
    return NextResponse.json({ mode: doc.data()?.mode ?? 'auto' })
  } catch (error) {
    console.error('Kipas API error:', error)
    return NextResponse.json({ error: 'Gagal membaca mode kipas' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  if (!cekSesi(request)) {
    return NextResponse.json({ error: 'Silakan masuk dulu' }, { status: 401 })
  }
  try {
    const { mode } = await request.json()
    if (!MODE.includes(mode)) {
      return NextResponse.json({ error: 'Mode tidak dikenal' }, { status: 400 })
    }
    await getAdminDb().collection('control').doc('kipas').set({ mode })
    return NextResponse.json({ mode })
  } catch (error) {
    console.error('Kipas API error:', error)
    return NextResponse.json({ error: 'Gagal menyimpan mode kipas' }, { status: 500 })
  }
}
