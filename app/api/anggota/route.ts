import { createHmac } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getAdminDb } from '@/lib/firebase-admin'

export const dynamic = 'force-dynamic'

const ANGGOTA = [
  { id: 'mogi', nama: 'Mogi Al Hakim', pin: process.env.PIN_MOGI },
  { id: 'fakhri', nama: 'Fakhri Adi Wicaksana', pin: process.env.PIN_FAKHRI },
  { id: 'raihan', nama: 'Raihan Rafandy', pin: process.env.PIN_RAIHAN },
]

// dianggap offline kalau tidak ada kabar selama ini
const BATAS_ONLINE_MS = 75000

const dokumen = () => getAdminDb().collection('control').doc('anggota')
const buatToken = (id: string, pin: string) => createHmac('sha256', pin).update(id).digest('hex')

export async function GET() {
  try {
    const terakhir = (await dokumen().get()).data() ?? {}
    const sekarang = Date.now()
    const data = ANGGOTA.map(({ id, nama }) => ({
      id,
      nama,
      online: sekarang - (terakhir[id] ?? 0) < BATAS_ONLINE_MS,
    }))
    return NextResponse.json({ data })
  } catch (error) {
    console.error('Anggota API error:', error)
    return NextResponse.json({ error: 'Gagal membaca anggota' }, { status: 500 })
  }
}

// { id, pin } untuk masuk, { id, token } untuk tanda "masih online",
// { id, token, keluar: true } untuk keluar
export async function POST(request: NextRequest) {
  try {
    const { id, pin, token, keluar } = await request.json()
    const orang = ANGGOTA.find((a) => a.id === id)
    if (!orang) return NextResponse.json({ error: 'Anggota tidak dikenal' }, { status: 400 })
    if (!orang.pin) return NextResponse.json({ error: 'PIN belum diatur di Vercel' }, { status: 503 })

    const benar = buatToken(orang.id, orang.pin)
    if (pin !== undefined) {
      if (pin !== orang.pin) {
        await new Promise((r) => setTimeout(r, 1000)) // perlambat tebak-tebakan PIN
        return NextResponse.json({ error: 'PIN salah' }, { status: 401 })
      }
    } else if (token !== benar) {
      return NextResponse.json({ error: 'Silakan masuk lagi' }, { status: 401 })
    }

    await dokumen().set({ [orang.id]: keluar ? 0 : Date.now() }, { merge: true })
    return NextResponse.json({ token: benar })
  } catch (error) {
    console.error('Anggota API error:', error)
    return NextResponse.json({ error: 'Gagal menyimpan status' }, { status: 500 })
  }
}
