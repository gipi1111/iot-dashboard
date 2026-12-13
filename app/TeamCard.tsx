'use client'

import { useSesi } from './LoginGate'

export function TeamCard() {
  const { saya, daftar, keluar } = useSesi()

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
            {saya === a.id && (
              <button onClick={keluar} className="text-[11px] text-base-content-muted hover:underline">Keluar</button>
            )}
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${a.online ? 'text-green-500 bg-green-500/10' : 'text-red-500 bg-red-500/10'}`}>
              {a.online ? 'Online' : 'Offline'}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
