'use client'

import { useCallback, useEffect, useState } from 'react'

interface Anggota {
  id: string
  nama: string
  online: boolean
}

interface Sesi {
  id: string
  token: string
}

const KUNCI = 'anggota-sesi'

const kirim = (isi: object) =>
  fetch('/api/anggota', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(isi),
  })

export function TeamCard({ onMasuk }: { onMasuk: (nama: string) => void }) {
  const [daftar, setDaftar] = useState<Anggota[]>([])
  const [sesi, setSesi] = useState<Sesi | null>(null)
  const [pesan, setPesan] = useState('')

  useEffect(() => {
    try {
      const simpan = localStorage.getItem(KUNCI)
      if (simpan) setSesi(JSON.parse(simpan))
    } catch {}
  }, [])

  const simpanSesi = useCallback((baru: Sesi | null) => {
    setSesi(baru)
    try {
      if (baru) localStorage.setItem(KUNCI, JSON.stringify(baru))
      else localStorage.removeItem(KUNCI)
    } catch {}
  }, [])

  const muat = useCallback(async () => {
    try {
      const res = await fetch('/api/anggota', { cache: 'no-store' })
      if (res.ok) setDaftar((await res.json()).data)
    } catch {}
  }, [])

  // kirim tanda online tiap 30 detik, hanya saat web sedang dibuka
  useEffect(() => {
    const denyut = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        if (sesi) {
          const res = await kirim(sesi)
          if (res.status === 401) simpanSesi(null)
        }
      } catch {}
      muat()
    }
    denyut()
    const timer = setInterval(denyut, 30000)
    document.addEventListener('visibilitychange', denyut)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', denyut)
    }
  }, [sesi, muat, simpanSesi])

  const namaSaya = daftar.find((a) => a.id === sesi?.id)?.nama
  useEffect(() => {
    onMasuk(namaSaya ? namaSaya.split(' ')[0] : '')
  }, [namaSaya, onMasuk])

  const masuk = async (id: string) => {
    const pin = window.prompt('Masukkan PIN kamu')
    if (!pin) return
    setPesan('')
    try {
      const res = await kirim({ id, pin })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      simpanSesi({ id, token: json.token })
    } catch (e) {
      setPesan(e instanceof Error ? e.message : 'Gagal masuk')
    }
  }

  const keluar = async () => {
    if (!sesi) return
    try {
      await kirim({ ...sesi, keluar: true })
    } catch {}
    simpanSesi(null)
    muat()
  }

  return (
    <section className="bg-card rounded-2xl border border-card p-5 shadow-card animate-fade-in-up">
      <h2 className="text-sm font-semibold text-base-content-muted uppercase tracking-wider mb-4">Anggota Tim</h2>
      <div className="space-y-3">
        {daftar.map((a) => (
          <div key={a.id} className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center text-primary font-semibold text-sm">
              {a.nama[0]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-base-content truncate">{a.nama}</p>
              <p className="text-[11px] text-base-content-muted truncate">Owner • Akses Penuh</p>
            </div>
            {sesi?.id === a.id ? (
              <button onClick={keluar} className="text-[11px] text-base-content-muted hover:underline">Keluar</button>
            ) : (
              !sesi && (
                <button onClick={() => masuk(a.id)} className="text-[11px] font-medium text-primary hover:underline">Ini saya</button>
              )
            )}
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${a.online ? 'text-green-500 bg-green-500/10' : 'text-red-500 bg-red-500/10'}`}>
              {a.online ? 'Online' : 'Offline'}
            </span>
          </div>
        ))}
      </div>
      {pesan && <p className="text-[11px] text-red-500 mt-3">{pesan}</p>}
    </section>
  )
}
