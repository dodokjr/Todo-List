// Pengaturan per folder, disimpan sebagai JSON di kolom `settings` workspace. Aman dipakai di server maupun client.
export type NoteEdit = 'all' | 'author';
export type WsSettings = { defaultView: string; defaultPriority: 'low' | 'med' | 'high'; noteEdit: NoteEdit };
export const DEFAULT_VIEWS: [string, string][] = [['board', 'Papan'], ['notes', 'Catatan'], ['timeline', 'Timeline'], ['calendar', 'Kalender'], ['agenda', 'Agenda']];

// Nilai yang tidak dikenal (atau data lama yang kosong) kembali ke bawaan
export function parseSettings(raw?: unknown): WsSettings {
  let o: any = raw;
  if (typeof raw === 'string') { try { o = JSON.parse(raw || '{}'); } catch { o = {}; } }
  return {
    defaultView: DEFAULT_VIEWS.some(([k]) => k === o?.defaultView) ? o.defaultView : 'board',
    defaultPriority: ['low', 'med', 'high'].includes(o?.defaultPriority) ? o.defaultPriority : 'med',
    noteEdit: o?.noteEdit === 'author' ? 'author' : 'all',
  };
}
