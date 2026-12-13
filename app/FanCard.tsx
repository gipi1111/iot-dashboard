'use client'

import { useEffect, useState } from 'react'

type Mode = 'auto' | 'on' | 'off'

const PILIHAN: Array<{ mode: Mode; label: string }> = [
  { mode: 'auto', label: 'Otomatis' },
  { mode: 'on', label: 'Nyalakan' },
  { mode: 'off', label: 'Matikan' },
]

export function FanCard({ fan, online }: { fan?: boolean; online: boolean }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const [pesan, setPesan] = useState('')
  const [sibuk, setSibuk] = useState(false)

  useEffect(() => {
    let aktif = true
    const ambil = async () => {
      try {
        const res = await fetch('/api/kipas', { cache: 'no-store' })
        const json = await res.json()
        if (aktif && res.ok) setMode(json.mode)
      } catch {}
    }
    ambil()
    const timer = setInterval(ambil, 10000)
    return () => {
      aktif = false
      clearInterval(timer)
    }
  }, [])

  const ubah = async (baru: Mode) => {
    const pin = window.prompt('Masukkan PIN kipas')
    if (!pin) return
    setSibuk(true)
    setPesan('')
    try {
      const res = await fetch('/api/kipas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: baru, pin }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setMode(baru)
      setPesan('Perintah terkirim, tunggu beberapa detik')
    } catch (e) {
      setPesan(e instanceof Error ? e.message : 'Gagal mengirim perintah')
    }
    setSibuk(false)
  }

  const status = !online || fan === undefined ? 'Tidak diketahui' : fan ? 'Menyala' : 'Mati'
  const warna = status === 'Menyala' ? 'text-green-500' : status === 'Mati' ? 'text-red-500' : 'text-base-content-muted'

  return (
    <section className="bg-card rounded-2xl border border-card p-5 shadow-card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-base-content-muted uppercase tracking-wider">Kipas</h2>
        <span className={`text-sm font-semibold ${warna}`}>{status}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {PILIHAN.map(p => (
          <button
            key={p.mode}
            onClick={() => ubah(p.mode)}
            disabled={sibuk}
            aria-pressed={mode === p.mode}
            className={`rounded-xl py-2 text-sm font-medium transition-colors ${
              mode === p.mode ? 'bg-green-600 text-white' : 'bg-base-200 text-base-content hover:bg-base-300'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {pesan && <p className="text-[11px] text-base-content-muted mt-3">{pesan}</p>}
    </section>
  )
}
