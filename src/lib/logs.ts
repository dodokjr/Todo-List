// Penampung error & warning di memori server (maksimal 300 entri) untuk dashboard developer.
export type Level = 'error' | 'warning';
export type LogEntry = { id: number; level: Level; source: string; message: string; detail: string; count: number; first: number; last: number };

const g = globalThis as any;
const st: { list: LogEntry[]; seq: number; patched: boolean } = g.__logs || (g.__logs = { list: [], seq: 0, patched: false });

// Sembunyikan data sensitif sebelum disimpan atau ditampilkan
export function redact(s: string) {
  return s
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')
    .replace(/-----BEGIN[\s\S]*?(-----END[^-]*-----|$)/g, '[kunci]')
    .replace(/AIza[\w-]{20,}/g, '[api-key]')
    .replace(/((?:password|passwordHash|token|secret|authorization|api[-_]?key)["']?\s*[:=]\s*)["']?[^\s"',&}]+/gi, '$1[disembunyikan]')
    .replace(/([\w.+-])[\w.+-]*@([\w-]+\.[\w.-]+)/g, '$1***@$2');
}

export function addLog(level: Level, source: string, message: string, detail = '') {
  const msg = redact(message).slice(0, 300);
  const now = Date.now();
  const i = st.list.findIndex((e) => e.level === level && e.source === source && e.message === msg);
  // kejadian yang sama digabung supaya satu error berulang tidak menenggelamkan yang lain
  const entry = i >= 0 ? st.list.splice(i, 1)[0] : { id: ++st.seq, level, source, message: msg, detail: '', count: 0, first: now, last: now };
  entry.count++;
  entry.last = now;
  if (detail) entry.detail = redact(detail).slice(0, 2000);
  st.list.unshift(entry);
  st.list.length = Math.min(st.list.length, 300);
}

export const getLogs = () => st.list;
export const clearLogs = () => { st.list.length = 0; };

const text = (a: unknown) => {
  if (a instanceof Error) return a.message;
  if (typeof a === 'string') return a;
  try { return JSON.stringify(a); } catch { return String(a); }
};

// Tangkap semua console.error / console.warn di server (log asli tetap tampil di terminal)
if (!st.patched) {
  st.patched = true;
  for (const [method, level] of [['error', 'error'], ['warn', 'warning']] as const) {
    const original = console[method].bind(console);
    console[method] = (...args: unknown[]) => {
      original(...args);
      try {
        const stack = args.find((a): a is Error => a instanceof Error)?.stack || '';
        addLog(level, 'server', args.map(text).join(' '), stack);
      } catch {}
    };
  }
  process.on?.('uncaughtExceptionMonitor', (e) => addLog('error', 'proses', e?.message || String(e), e?.stack));
}
