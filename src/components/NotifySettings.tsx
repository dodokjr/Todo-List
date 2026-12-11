'use client';
import { useEffect, useState } from 'react';
import { FiBell, FiClock, FiMessageCircle, FiMoon, FiVolume2 } from 'react-icons/fi';
import { askDesktop, desktopSupported, getPrefs, isQuiet, playSound, registerSW, setPrefs, testDesktop, unlockSound, type NotifyPrefs, type SoundKind } from '@/lib/sound';
import { toast } from '@/lib/toast';
import { disablePush, enablePush, pushState, type PushState } from '@/lib/pushclient';

function Switch({ on, onChange, label, desc }: { on: boolean; onChange: (v: boolean) => void; label: string; desc?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0"><p className="text-sm font-medium">{label}</p>{desc && <p className="text-xs text-ink/55">{desc}</p>}</div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 ${on ? 'bg-moss' : 'bg-ink/20'}`}>
        <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
      </button>
    </div>
  );
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hh = (h: number) => `${String(h).padStart(2, '0')}.00`;
const TESTS: [SoundKind, string, typeof FiBell][] = [['chat', 'Chat', FiMessageCircle], ['deadline', 'Tenggat', FiClock], ['alert', 'Alert', FiBell]];

// Pengaturan notifikasi & suara (tersimpan di perangkat ini)
export default function NotifySettings() {
  const [p, setP] = useState<NotifyPrefs | null>(null);
  const [perm, setPerm] = useState<string>('default');
  const [push, setPush] = useState<PushState | null>(null); const [pushBusy, setPushBusy] = useState(false);
  useEffect(() => { pushState().then(setPush).catch(() => setPush('unsupported')); }, []);
  useEffect(() => { setP(getPrefs()); setPerm(desktopSupported() ? Notification.permission : 'unsupported'); }, []);
  if (!p) return <div className="h-40" aria-hidden />;
  const set = (x: Partial<NotifyPrefs>) => setP(setPrefs(x));
  const desktop = async (v: boolean) => {
    if (!v) return set({ desktop: false });
    const r = await askDesktop(); setPerm(r);
    if (r === 'granted') { set({ desktop: true }); toast.success('Notifikasi browser aktif.'); }
    else if (r === 'unsupported') toast.warning('Browser ini tidak mendukung notifikasi sistem.');
    else toast.warning('Izin notifikasi ditolak. Aktifkan lewat pengaturan situs di browser.');
  };
  // Push: notifikasi sampai walau TodoFlow ditutup (butuh kunci VAPID di server)
  const togglePush = async (v: boolean) => {
    if (pushBusy) return; setPushBusy(true);
    try {
      if (v) { const r = await enablePush(); if (r.ok) toast.success('Push aktif di perangkat ini.'); else toast.warning(r.error || 'Gagal mengaktifkan push.'); }
      else { await disablePush(); toast.success('Push dimatikan di perangkat ini.'); }
      setPush(await pushState());
    } finally { setPushBusy(false); }
  };
  const pushDesc = push === 'unavailable' ? 'Belum diaktifkan oleh admin server (butuh kunci VAPID).' : push === 'denied' ? 'Diblokir oleh browser. Ubah lewat pengaturan situs.' : push === 'unsupported' ? 'Tidak didukung browser ini (di iPhone, pasang TodoFlow ke Layar Utama dulu).' : 'Tugas baru, mention, pesan, dan pengingat tenggat sampai walau aplikasi ditutup. Hanya untuk perangkat ini.';
  return (
    <div className="divide-y divide-ink/10">
      <Switch on={p.sound} onChange={(v) => { unlockSound(); set({ sound: v }); if (v) playSound('chat', true); }} label="Suara notifikasi" desc="Chat, permintaan teman, alert, dan pengingat tenggat." />
      <div className={`py-3 ${p.sound ? '' : 'pointer-events-none opacity-40'}`}>
        <label className="flex items-center gap-3 text-sm"><FiVolume2 className="shrink-0 text-moss" />
          <span className="w-16 shrink-0 font-medium">Volume</span>
          <input type="range" min={10} max={100} step={5} value={Math.round(p.volume * 100)} aria-label="Volume notifikasi" onChange={(e) => set({ volume: Number(e.target.value) / 100 })} className="w-full accent-moss" />
          <span className="w-10 shrink-0 text-right text-xs text-ink/55">{Math.round(p.volume * 100)}%</span>
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {TESTS.map(([k, label, Icon]) => (
            <button key={k} type="button" onClick={() => { unlockSound(); playSound(k, true); }} className="flex items-center gap-1.5 rounded-xl bg-moss/10 px-3 py-1.5 text-xs font-medium text-moss transition hover:bg-moss/20 active:scale-95"><Icon size={14} />Tes suara {label}</button>
          ))}
        </div>
      </div>
      <div className="py-1">
        <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-ink/45">Jenis notifikasi</p>
        <Switch on={p.chat} onChange={(v) => set({ chat: v })} label="Chat pribadi" desc="Pesan dari teman." />
        <Switch on={p.group} onChange={(v) => set({ group: v })} label="Chat grup" desc="Pesan di grup tim kamu." />
        <Switch on={p.friend} onChange={(v) => set({ friend: v })} label="Teman" desc="Permintaan pertemanan dan konfirmasinya." />
        <Switch on={p.task} onChange={(v) => set({ task: v })} label="Tugas & grup" desc="Tugas yang diberikan kepadamu, tugas buatanmu yang selesai, dan permintaan bergabung ke grup." />
        <p className="pb-1 text-xs text-ink/50">Yang dimatikan tidak lagi memunculkan alert atau suara, tetapi tetap tercatat di halaman Notifikasi.</p>
      </div>
      <div className="py-1">
        <Switch on={p.quiet} onChange={(v) => set({ quiet: v })} label="Jangan ganggu" desc={p.quiet ? (isQuiet() ? 'Sedang aktif: tanpa suara dan notifikasi browser.' : 'Aktif pada jam yang dipilih: tanpa suara dan notifikasi browser.') : 'Matikan suara dan notifikasi browser pada jam tertentu (alert di layar tetap muncul).'} />
        <div className={`flex items-center gap-2 pb-3 text-sm ${p.quiet ? '' : 'pointer-events-none opacity-40'}`}>
          <FiMoon className="shrink-0 text-moss" aria-hidden />
          <label className="flex items-center gap-2">Dari
            <select value={p.quietFrom} onChange={(e) => set({ quietFrom: Number(e.target.value) })} aria-label="Mulai jangan ganggu" className="rounded-lg border border-ink/15 bg-card px-2 py-1.5 text-sm">{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
          </label>
          <label className="flex items-center gap-2">sampai
            <select value={p.quietTo} onChange={(e) => set({ quietTo: Number(e.target.value) })} aria-label="Selesai jangan ganggu" className="rounded-lg border border-ink/15 bg-card px-2 py-1.5 text-sm">{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
          </label>
        </div>
      </div>
      <Switch on={p.deadline} onChange={(v) => set({ deadline: v })} label="Pengingat tenggat" desc="Tugasmu yang terlambat, jatuh tempo hari ini, atau besok. Dicek saat aplikasi dibuka dan tiap 10 menit." />
      <Switch on={p.desktop && perm === 'granted'} onChange={desktop} label="Notifikasi browser" desc={perm === 'denied' ? 'Diblokir oleh browser. Ubah lewat pengaturan situs.' : perm === 'unsupported' ? 'Tidak didukung browser ini.' : 'Muncul saat tab di latar belakang (aplikasi harus masih terbuka).'} />
      {push && <div className={push === 'unavailable' || push === 'unsupported' || push === 'denied' || pushBusy ? 'pointer-events-none opacity-60' : ''}><Switch on={push === 'on'} onChange={togglePush} label="Push saat aplikasi ditutup" desc={pushDesc} /></div>}
      {p.desktop && perm === 'granted' && (
        <div className="py-3">
          <button type="button" onClick={() => { registerSW(); testDesktop(); }} className="flex items-center gap-1.5 rounded-xl bg-moss/10 px-3 py-1.5 text-xs font-medium text-moss transition hover:bg-moss/20 active:scale-95"><FiBell size={14} />Tes notifikasi browser</button>
        </div>
      )}
    </div>
  );
}
