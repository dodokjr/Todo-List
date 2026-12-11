// Tambah cepat dengan bahasa natural (Indonesia). Murni (tanpa efek samping), aman di client maupun server.
// Contoh: "Rapat desain besok !tinggi #kerja @rina"  ->  { title: 'Rapat desain', due: <besok>, priority: 'high', labels: ['kerja'], mention: 'rina' }
import { wibDay, addDays } from './taskx';

export type Quick = { title: string; due: string; priority: '' | 'low' | 'med' | 'high'; labels: string[]; mention: string; found: string[] };

const HARI: Record<string, number> = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6 };
const BULAN: Record<string, number> = { jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, jun: 6, juni: 6, jul: 7, juli: 7, agu: 8, agt: 8, agustus: 8, sep: 9, september: 9, okt: 10, oktober: 10, nov: 11, november: 11, des: 12, desember: 12 };
const PRIO: Record<string, 'low' | 'med' | 'high'> = { tinggi: 'high', penting: 'high', urgent: 'high', high: 'high', sedang: 'med', med: 'med', normal: 'med', rendah: 'low', santai: 'low', low: 'low' };

const pad = (n: number) => String(n).padStart(2, '0');
const valid = (y: number, m: number, d: number) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d; };
// Tanggal lengkap berikutnya untuk (bulan, hari): tahun ini, atau tahun depan bila sudah lewat lebih dari 1 hari
function nextDate(today: string, m: number, d: number): string {
  const y = Number(today.slice(0, 4)); const cand = (yy: number) => `${yy}-${pad(m)}-${pad(d)}`;
  if (!valid(y, m, d)) return ''; return cand(y) >= addDays(today, -1) ? cand(y) : valid(y + 1, m, d) ? cand(y + 1) : '';
}
const dow = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

// useDate=false: jangan baca kata tanggal (dipakai saat pengguna sudah memilih tenggat sendiri, agar kata di judul tidak terpotong)
export function parseQuick(input: string, today = wibDay(), useDate = true): Quick {
  let s = ` ${input} `; const found: string[] = []; let due = ''; let priority: Quick['priority'] = ''; let mention = '';
  const cut = (re: RegExp, f: (m: RegExpMatchArray) => boolean, label: string) => {
    const m = s.match(re); if (!m || !f(m)) return false; s = s.replace(re, ' '); found.push(label); return true;
  };
  // #label
  const labels: string[] = [];
  s = s.replace(/(\s)#([\p{L}\p{N}_-]{1,20})(?=\s)/gu, (_, sp, l) => { if (labels.length < 6 && !labels.some((x) => x.toLowerCase() === l.toLowerCase())) labels.push(l); return sp; });
  if (labels.length) found.push('label');
  // !prioritas
  cut(/\s!([a-z]+)(?=\s)/i, (m) => { const p = PRIO[m[1].toLowerCase()]; if (p) priority = p; return !!p; }, 'prioritas');
  // @nama (hanya kata pertama; penautan ke anggota dilakukan UI)
  cut(/\s@([\p{L}\p{N}_.-]{2,30})(?=\s)/u, (m) => { mention = m[1]; return true; }, 'penanggung jawab');
  if (useDate) {
  // Tanggal. Urutan: ISO, DD/MM(/YYYY), "5 mei", kata relatif, nama hari
  if (!due) cut(/\s(\d{4})-(\d{2})-(\d{2})(?=\s)/, (m) => { if (!valid(+m[1], +m[2], +m[3])) return false; due = `${m[1]}-${m[2]}-${m[3]}`; return true; }, 'tenggat');
  if (!due) cut(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/, (m) => {
    const d = +m[1]; const mo = +m[2]; let y = m[3] ? +m[3] : 0; if (y && y < 100) y += 2000;
    due = y ? (valid(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : '') : nextDate(today, mo, d); return !!due;
  }, 'tenggat');
  if (!due) cut(/\s(\d{1,2})\s+(jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun[i]?|jul[i]?|agu(?:stus)?|agt|sep(?:tember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?)(?:\s+(\d{4}))?(?=\s)/i, (m) => {
    const mo = BULAN[m[2].toLowerCase()]; const y = m[3] ? +m[3] : 0; due = y ? (valid(y, mo, +m[1]) ? `${y}-${pad(mo)}-${pad(+m[1])}` : '') : nextDate(today, mo, +m[1]); return !!due;
  }, 'tenggat');
  if (!due) cut(/\s(hari ini|hr ini|today|besok|esok|lusa|minggu depan|pekan depan)(?=\s)/i, (m) => {
    const k = m[1].toLowerCase(); due = /ini|today/.test(k) ? today : /besok|esok/.test(k) ? addDays(today, 1) : k === 'lusa' ? addDays(today, 2) : addDays(today, 7); return true;
  }, 'tenggat');
  if (!due) cut(/\s(?:hari\s+)?(senin|selasa|rabu|kamis|jum'?at|sabtu|minggu|ahad)(?:\s+(?:ini|depan))?(?=\s)/i, (m) => {
    const t = HARI[m[1].toLowerCase()]; let diff = (t - dow(today) + 7) % 7; if (diff === 0) diff = 7; // nama hari = kemunculan berikutnya, bukan hari ini
    due = addDays(today, diff); return true;
  }, 'tenggat');
  }
  const title = s.replace(/\s+/g, ' ').trim();
  return { title: title || input.trim(), due, priority, labels, mention, found };
}

// Teks ringkas untuk pratinjau di bawah kolom judul, mis. "Tenggat 2026-12-12 · Prioritas tinggi · #kerja"
const PL: Record<string, string> = { low: 'rendah', med: 'sedang', high: 'tinggi' };
export const quickPreview = (q: Quick) => [q.due && `Tenggat ${q.due}`, q.priority && `Prioritas ${PL[q.priority]}`, q.labels.length && q.labels.map((l) => `#${l}`).join(' '), q.mention && `@${q.mention}`].filter(Boolean).join(' · ');
