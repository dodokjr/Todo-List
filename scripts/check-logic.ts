import { calcStreak } from '../src/lib/streak';
import { parseQuick } from '../src/lib/quickadd';
const iso = (d: string) => `${d}T05:00:00Z`; // 12:00 WIB
const today = '2026-12-11';
const mk = (days: string[]) => days.map(iso);
const now = Date.parse('2026-12-11T05:00:00Z');
const log = (n: string, v: any) => console.log(n.padEnd(34), JSON.stringify(v));
// 7 hari berturut, lalu bolong 1 hari, lalu 1 hari -> streak lanjut (8 hari aktif)
log('freeze dipakai', calcStreak(mk(['2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07','2026-12-08','2026-12-10','2026-12-11']), now).current);
log('bolong sebelum 6 hari (putus)', calcStreak(mk(['2026-12-08','2026-12-10','2026-12-11']), now).current);
log('bolong 2 hari (putus)', calcStreak(mk(['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07','2026-12-11']), now).current);
log('kemarin aktif, hari ini belum', calcStreak(mk(['2026-12-09','2026-12-10']), now).current);
log('kosong', calcStreak([], now).current);
for (const t of ['Rapat desain besok !tinggi #kerja @rina','Kirim laporan senin','Bayar listrik 25/12','Ujian 5 mei 2027','Beli kado 3 januari','Review minggu depan !rendah','besok','Tulis bab 2 hari jumat #skripsi', 'Selesaikan 2.5 juta anggaran']) log(t, parseQuick(t, today));
log('useDate=false', parseQuick('Rapat senin #x', today, false));
