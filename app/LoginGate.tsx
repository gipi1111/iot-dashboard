'use client'

import { createContext, FormEvent, ReactNode, useCallback, useContext, useEffect, useState } from 'react'

export interface Anggota {
  id: string
  nama: string
  online?: boolean
}

interface Sesi {
  saya: string
  daftar: Anggota[]
  keluar: () => Promise<void>
}

const SesiContext = createContext<Sesi | null>(null)

export function useSesi() {
  const sesi = useContext(SesiContext)
  if (!sesi) throw new Error('useSesi harus di dalam LoginGate')
  return sesi
}

const kirim = (isi: object) =>
  fetch('/api/anggota', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(isi),
  })

// Semua halaman dibungkus komponen ini: belum login = hanya form masuk
export function LoginGate({ children }: { children: ReactNode }) {
  const [saya, setSaya] = useState<string | null>(null)
  const [daftar, setDaftar] = useState<Anggota[]>([])
  const [siap, setSiap] = useState(false)
  const [pilih, setPilih] = useState('')
  const [pin, setPin] = useState('')
  const [pesan, setPesan] = useState('')
  const [sibuk, setSibuk] = useState(false)

  const muat = useCallback(async () => {
    try {
      const res = await fetch('/api/anggota', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const json = await res.json()
      setDaftar(json.data)
      setSaya(json.saya)
      setSiap(true)
    } catch {
      setPesan('Tidak bisa menghubungi server')
    }
  }, [])

  useEffect(() => {
    muat()
  }, [muat])

  // tanda online tiap 30 detik selama web dibuka; kalau gagal baca, coba lagi
  useEffect(() => {
    const denyut = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        if (saya) await kirim({})
      } catch {}
      muat()
    }
    const timer = setInterval(denyut, 30000)
    document.addEventListener('visibilitychange', denyut)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', denyut)
    }
  }, [saya, muat])

  const masuk = async (e: FormEvent) => {
    e.preventDefault()
    setSibuk(true)
    setPesan('')
    try {
      const res = await kirim({ id: pilih, pin })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setPin('')
      await muat()
    } catch (err) {
      setPesan(err instanceof Error ? err.message : 'Gagal masuk')
    }
    setSibuk(false)
  }

  const keluar = useCallback(async () => {
    try {
      await kirim({ keluar: true })
    } catch {}
    await muat()
  }, [muat])

  if (saya) {
    return <SesiContext.Provider value={{ saya, daftar, keluar }}>{children}</SesiContext.Provider>
  }

  return (
    <div className="min-h-screen bg-base-100 flex items-center justify-center p-4">
      <form onSubmit={masuk} className="w-full max-w-sm bg-card rounded-2xl border border-card p-6 shadow-card space-y-4">
        <div>
          <h1 className="text-lg font-semibold text-base-content">IoT Smart Monitor</h1>
          <p className="text-sm text-base-content-muted">
            {siap ? 'Pilih nama, lalu masukkan PIN' : 'Memuat...'}
          </p>
        </div>

        <div className="space-y-2">
          {daftar.map((a) => (
            <button
              type="button"
              key={a.id}
              onClick={() => { setPilih(a.id); setPesan('') }}
              aria-pressed={pilih === a.id}
              className={`w-full text-left rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                pilih === a.id ? 'bg-green-600 text-white' : 'bg-base-200 text-base-content hover:bg-base-300'
              }`}
            >
              {a.nama}
            </button>
          ))}
        </div>

        <input
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          aria-label="PIN"
          placeholder="PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl bg-base-200 border border-card text-base-content focus:outline-none focus:ring-2 focus:ring-green-600"
        />

        <button
          type="submit"
          disabled={!pilih || !pin || sibuk}
          className="w-full rounded-xl py-2.5 text-sm font-semibold bg-green-600 text-white disabled:opacity-50"
        >
          {sibuk ? 'Memeriksa...' : 'Masuk'}
        </button>

        {pesan && <p className="text-sm text-red-500">{pesan}</p>}
      </form>
    </div>
  )
}
