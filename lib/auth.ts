import { createHmac, timingSafeEqual } from 'crypto'
import { NextRequest } from 'next/server'

export const COOKIE = 'sesi'
export const MASA_SESI_DETIK = 7 * 24 * 60 * 60 // login berlaku 7 hari

export const ANGGOTA = [
  { id: 'mogi', nama: 'Mogi Al Hakim', pin: process.env.PIN_MOGI },
  { id: 'fakhri', nama: 'Fakhri Adi Wicaksana', pin: process.env.PIN_FAKHRI },
  { id: 'raihan', nama: 'Raihan Rafandy', pin: process.env.PIN_RAIHAN },
]

// kunci tanda tangan memakai rahasia server + PIN, jadi ganti PIN = sesi lama hangus
const tandaTangan = (isi: string, pin: string) =>
  createHmac('sha256', `${process.env.FIREBASE_SERVICE_ACCOUNT}:${pin}`).update(isi).digest('hex')

export function samaPersis(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function buatSesi(id: string, pin: string) {
  const isi = `${id}.${Date.now() + MASA_SESI_DETIK * 1000}`
  return `${isi}.${tandaTangan(isi, pin)}`
}

// mengembalikan anggota yang sedang login, atau null
export function cekSesi(request: NextRequest) {
  const [id, habis, tanda] = (request.cookies.get(COOKIE)?.value ?? '').split('.')
  const orang = ANGGOTA.find((a) => a.id === id)
  if (!orang?.pin || !tanda || !(Number(habis) > Date.now())) return null
  return samaPersis(tanda, tandaTangan(`${id}.${habis}`, orang.pin)) ? orang : null
}
