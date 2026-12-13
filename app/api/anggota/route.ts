import { NextRequest, NextResponse } from 'next/server'
import { getAdminDb } from '@/lib/firebase-admin'
import { ANGGOTA, COOKIE, MASA_SESI_DETIK, buatSesi, cekSesi, samaPersis } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// dianggap offline kalau tidak ada kabar selama ini
const BATAS_ONLINE_MS = 75000
// salah PIN sebanyak ini = nama itu dikunci sementara
const MAKS_SALAH = 5
const KUNCI_MS = 5 * 60 * 1000

const dokumen = () => getAdminDb().collection('control').doc('anggota')
const catatanSalah = () => getAdminDb().collection('control').doc('login')

const tandaiOnline = (id: string, waktu: number) => dokumen().set({ [id]: waktu }, { merge: true })

// belum login: hanya daftar nama untuk halaman masuk
export async function GET(request: NextRequest) {
  try {
    const saya = cekSesi(request)
    if (!saya) {
      return NextResponse.json({ saya: null, data: ANGGOTA.map(({ id, nama }) => ({ id, nama })) })
    }
    const terakhir = (await dokumen().get()).data() ?? {}
    const sekarang = Date.now()
    const data = ANGGOTA.map(({ id, nama }) => ({
      id,
      nama,
      online: id === saya.id || sekarang - (terakhir[id] ?? 0) < BATAS_ONLINE_MS,
    }))
    return NextResponse.json({ saya: saya.id, data })
  } catch (error) {
    console.error('Anggota API error:', error)
    return NextResponse.json({ error: 'Gagal membaca anggota' }, { status: 500 })
  }
}

// { id, pin } untuk masuk, {} untuk tanda "masih online", { keluar: true } untuk keluar
export async function POST(request: NextRequest) {
  try {
    const { id, pin, keluar } = await request.json()

    if (pin === undefined) {
      const saya = cekSesi(request)
      if (!saya) return NextResponse.json({ error: 'Silakan masuk lagi' }, { status: 401 })
      await tandaiOnline(saya.id, keluar ? 0 : Date.now())
      const res = NextResponse.json({ ok: true })
      if (keluar) res.cookies.delete(COOKIE)
      return res
    }

    const orang = ANGGOTA.find((a) => a.id === id)
    if (!orang) return NextResponse.json({ error: 'Anggota tidak dikenal' }, { status: 400 })
    if (!orang.pin) return NextResponse.json({ error: 'PIN belum diatur di Vercel' }, { status: 503 })

    // percobaan dicatat dulu (dalam transaksi) supaya tidak bisa ditebak serentak
    const boleh = await getAdminDb().runTransaction(async (t) => {
      const lama = (await t.get(catatanSalah())).data()?.[orang.id]
      const sekarang = Date.now()
      const masihDihitung = lama && sekarang - lama.sejak < KUNCI_MS
      const jumlah = masihDihitung ? lama.jumlah : 0
      if (jumlah >= MAKS_SALAH) return false
      const sejak = masihDihitung ? lama.sejak : sekarang
      t.set(catatanSalah(), { [orang.id]: { jumlah: jumlah + 1, sejak } }, { merge: true })
      return true
    })
    if (!boleh) {
      return NextResponse.json({ error: 'Terlalu sering salah, coba lagi 5 menit lagi' }, { status: 429 })
    }
    if (!samaPersis(String(pin), orang.pin)) {
      return NextResponse.json({ error: 'PIN salah' }, { status: 401 })
    }

    await catatanSalah().set({ [orang.id]: { jumlah: 0, sejak: 0 } }, { merge: true })
    await tandaiOnline(orang.id, Date.now())
    const res = NextResponse.json({ ok: true })
    res.cookies.set(COOKIE, buatSesi(orang.id, orang.pin), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: MASA_SESI_DETIK,
    })
    return res
  } catch (error) {
    console.error('Anggota API error:', error)
    return NextResponse.json({ error: 'Gagal menyimpan status' }, { status: 500 })
  }
}
