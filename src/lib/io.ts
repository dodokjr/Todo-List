import type { T } from '@/components/t';
// Impor/ekspor tugas: CSV dan iCalendar (.ics). Berjalan di browser.
const q = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export const HEAD = ['judul', 'prioritas', 'status', 'mulai', 'tenggat', 'penanggung_jawab', 'label'];

export function tasksToCsv(tasks: T[], nameOf: (u: string) => string): string {
  const rows = tasks.map((t) => [t.title, t.priority, t.status, t.start || '', t.due || '', t.assignee ? nameOf(t.assignee) : '', (t.labels || '').split(',').join(';')].map(String).map(q).join(','));
  return '\uFEFF' + [HEAD.join(','), ...rows].join('\r\n');
}

// Parser CSV sederhana (kutip ganda, koma/titik koma sebagai pemisah, baris baru di dalam kutip)
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, ''); const first = t.split(/\r?\n/, 1)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const out: string[][] = []; let row: string[] = []; let cur = ''; let inq = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inq) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else inq = false; } else cur += c; }
    else if (c === '"') inq = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim())) out.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x.trim())) out.push(row);
  return out;
}
const KEYS: Record<string, string> = { judul: 'title', title: 'title', nama: 'title', tugas: 'title', task: 'title', prioritas: 'priority', priority: 'priority', status: 'status', mulai: 'start', start: 'start', tenggat: 'due', due: 'due', deadline: 'due', penanggung_jawab: 'assignee', 'penanggung jawab': 'assignee', assignee: 'assignee', label: 'labels', labels: 'labels', tag: 'labels' };
// Ubah tanggal "31/12/2026" atau "2026-12-31" menjadi YYYY-MM-DD; selain itu kosong
const normDate = (s: string) => {
  const v = s.trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
};
export function csvToTasks(text: string): Record<string, string>[] {
  const rows = parseCsv(text); if (rows.length < 2) return [];
  const cols = rows[0].map((h) => KEYS[h.trim().toLowerCase()] || '');
  if (!cols.includes('title')) return [];
  return rows.slice(1).map((r) => {
    const o: Record<string, string> = {}; cols.forEach((k, i) => { if (k) o[k] = (r[i] || '').trim(); });
    if (o.due) o.due = normDate(o.due); if (o.start) o.start = normDate(o.start); if (o.labels) o.labels = o.labels.split(/[;|]/).join(',');
    return o;
  }).filter((o) => o.title);
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const d8 = (s: string) => s.replace(/-/g, '');
const next = (s: string) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10).replace(/-/g, ''); };
// Acara sehari penuh per tugas (rentang mulai–tenggat bila ada) yang bisa diimpor ke Google Calendar / Apple Calendar / Outlook
export function tasksToIcs(tasks: T[], calName: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = tasks.filter((t) => t.due || t.start).map((t) => {
    const a = t.start && t.due ? (t.start <= t.due ? t.start : t.due) : t.start || t.due; const b = t.start && t.due ? (t.start <= t.due ? t.due : t.start) : a;
    return ['BEGIN:VEVENT', `UID:${t.id}@todoflow`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(a)}`, `DTEND;VALUE=DATE:${next(b)}`, `SUMMARY:${esc((t.status === 'done' ? '✓ ' : '') + t.title)}`, `DESCRIPTION:${esc(`Prioritas: ${t.priority}${t.labels ? ` · Label: ${t.labels.split(',').join(', ')}` : ''}`)}`, 'END:VEVENT'].join('\r\n');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TodoFlow//ID', `X-WR-CALNAME:${esc(calName)}`, ...ev, 'END:VCALENDAR'].join('\r\n');
}
export function download(name: string, text: string, mime: string) {
  const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
