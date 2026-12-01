// Template folder: tugas contoh yang dibuat otomatis saat folder baru dibuat.
export type Tpl = { id: string; name: string; desc: string; emoji: string; tasks: { title: string; priority: 'low' | 'med' | 'high'; day: number; labels?: string; check?: string[] }[] };
export const TEMPLATES: Tpl[] = [
  { id: 'sprint', name: 'Sprint software', desc: 'Perencanaan sampai rilis', emoji: '🚀', tasks: [
    { title: 'Sprint planning', priority: 'high', day: 0, labels: 'Rencana', check: ['Tentukan tujuan sprint', 'Pilih backlog', 'Estimasi tugas'] },
    { title: 'Desain & riset teknis', priority: 'med', day: 2, labels: 'Desain' },
    { title: 'Implementasi fitur utama', priority: 'high', day: 7, labels: 'Dev', check: ['Backend', 'Frontend', 'Integrasi'] },
    { title: 'Code review & testing', priority: 'med', day: 10, labels: 'QA' },
    { title: 'Rilis & retrospektif', priority: 'med', day: 14, labels: 'Rilis' },
  ] },
  { id: 'konten', name: 'Konten sosmed', desc: 'Kalender konten mingguan', emoji: '📱', tasks: [
    { title: 'Riset ide & tren konten', priority: 'med', day: 1, labels: 'Riset' },
    { title: 'Tulis caption & naskah', priority: 'med', day: 3, labels: 'Naskah' },
    { title: 'Produksi foto / video', priority: 'high', day: 5, labels: 'Produksi', check: ['Siapkan properti', 'Pengambilan gambar', 'Seleksi hasil'] },
    { title: 'Edit & jadwalkan posting', priority: 'med', day: 6, labels: 'Edit' },
    { title: 'Evaluasi performa', priority: 'low', day: 9, labels: 'Analitik' },
  ] },
  { id: 'skripsi', name: 'Proyek skripsi', desc: 'Dari proposal sampai sidang', emoji: '🎓', tasks: [
    { title: 'Finalisasi judul & proposal', priority: 'high', day: 3, labels: 'Proposal' },
    { title: 'Tinjauan pustaka (Bab 2)', priority: 'med', day: 14, labels: 'Penulisan' },
    { title: 'Pengumpulan data', priority: 'high', day: 30, labels: 'Penelitian' },
    { title: 'Analisis & pembahasan', priority: 'med', day: 45, labels: 'Penulisan' },
    { title: 'Konsultasi dosen pembimbing', priority: 'low', day: 7, labels: 'Bimbingan' },
    { title: 'Persiapan sidang', priority: 'high', day: 60, labels: 'Sidang', check: ['Slide presentasi', 'Latihan tanya jawab', 'Cetak naskah'] },
  ] },
  { id: 'acara', name: 'Acara / event', desc: 'Persiapan hari-H', emoji: '🎉', tasks: [
    { title: 'Tentukan konsep, anggaran, dan tanggal', priority: 'high', day: 2, labels: 'Rencana' },
    { title: 'Booking tempat & vendor', priority: 'high', day: 7, labels: 'Vendor' },
    { title: 'Promosi & pendaftaran', priority: 'med', day: 10, labels: 'Promosi' },
    { title: 'Gladi resik', priority: 'med', day: 20, labels: 'Persiapan' },
    { title: 'Hari-H & evaluasi', priority: 'high', day: 21, labels: 'Eksekusi' },
  ] },
];
export const tplById = (id: unknown) => TEMPLATES.find((t) => t.id === id);
