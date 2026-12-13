import { NextRequest, NextResponse } from 'next/server'
import { getAdminDb } from '@/lib/firebase-admin'
import { cekSesi } from '@/lib/auth'
import { Timestamp } from 'firebase-admin/firestore'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  if (!cekSesi(request)) {
    return NextResponse.json({ error: 'Silakan masuk dulu' }, { status: 401 })
  }
  try {
    const adminDb = getAdminDb()
    const { searchParams } = new URL(request.url)
    const limitParam = searchParams.get('limit')
    const limitCount = Math.min(Math.max(parseInt(limitParam ?? '', 10) || 100, 1), 200)

    const snapshot = await adminDb
      .collection('sensor_log')
      .orderBy('timestamp', 'desc')
      .limit(limitCount)
      .get()

    const data = snapshot.docs.map(doc => {
      const d = doc.data()
      return {
        id: doc.id,
        t_lm: d.t_lm,
        t_dht: d.t_dht,
        hum: d.hum,
        fan: d.fan,
        timestamp: d.timestamp instanceof Timestamp ? d.timestamp.toDate().toISOString() : d.timestamp,
      }
    }).reverse()

    return NextResponse.json({ data })
  } catch (error) {
    console.error('History API error:', error)
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 })
  }
}