import { toast } from './toast';
// Panggil API Goals/Habits/Dependensi. Mengembalikan true bila berhasil; pesan galat ditampilkan sebagai toast.
export async function planCall(wid: string, body: Record<string, unknown>): Promise<boolean> {
  try {
    const x = await fetch(`/api/workspaces/${wid}/plan`, { method: 'POST', body: JSON.stringify(body) });
    if (x.ok) return true;
    const d = await x.json().catch(() => ({})); toast.error(d.error || 'Gagal menyimpan.');
  } catch { toast.error('Tidak ada koneksi. Coba lagi.'); }
  return false;
}
