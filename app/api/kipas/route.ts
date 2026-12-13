import { NextRequest, NextResponse } from 'next/server'
import { getAdminDb } from '@/lib/firebase-admin'

export const dynamic = 'force-dynamic'

const MODE = ['auto', 'on', 'off']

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
  try {
    const { mode, pin } = await request.json()
    if (!process.env.KIPAS_PIN) {
      return NextResponse.json({ error: 'KIPAS_PIN belum diatur di Vercel' }, { status: 503 })
    }
    if (pin !== process.env.KIPAS_PIN) {
      return NextResponse.json({ error: 'PIN salah' }, { status: 401 })
    }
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
