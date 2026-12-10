# Fitur Baru: Setup untuk Pengelola Server

Dokumen ini merangkum yang perlu disiapkan agar fitur baru TodoFlow berjalan. Cara pakai untuk pengguna ada di `PANDUAN-PENGGUNAAN.md` (bagian 10).

## Daftar fitur

Label warna, tautan/lampiran, subtugas dengan penanggung jawab dan tenggat, @mention, reaksi dan balasan Chat, pengingat kustom, Mode Fokus (Pomodoro), halaman Hari Ini, streak dan lencana, konfeti, tampilan Beban kerja, template folder, tautan undangan `/join/<ID>`, impor CSV, ekspor CSV dan `.ics`, pencarian tugas di palet perintah, ringkasan mingguan, Asisten AI (Gemini), dan Chat AI percakapan di `/dashboard/ai`.

## 1. Variabel `.env`

```
# Asisten AI (wajib agar fitur AI aktif; tanpa ini tombol AI memberi pesan "belum aktif")
GEMINI_API_KEY=kunci-dari-https://aistudio.google.com/apikey
# Opsional. Bila kosong dicoba berurutan (semuanya punya tier gratis): gemini-3.5-flash, gemini-3.1-flash-lite, gemini-2.5-flash, gemini-2.5-flash-lite
GEMINI_MODEL=gemini-3.5-flash

# Sudah ada sebelumnya, dipakai juga oleh cron baru
CRON_SECRET=string-acak-panjang
APP_URL=https://alamat-situsmu
```

Nama model Gemini berubah dari waktu ke waktu. Bila muncul error model tidak ditemukan, isi `GEMINI_MODEL` dengan nama yang ada di https://ai.google.dev/gemini-api/docs/models.

Tier gratis Gemini API memakai kunci dari Google AI Studio dan punya batas permintaan per menit/hari (angkanya ada di AI Studio, bagian Rate limits). Pada tier gratis, Google dapat memakai data yang dikirim untuk meningkatkan produknya; pakai tier berbayar bila datamu sensitif.

## 2. Perubahan database

### Firestore
Tidak perlu migrasi. Dokumen lama tanpa kolom baru tetap berfungsi. Koleksi `tasks` mendapat kolom `labels`, `links`, `remind`; koleksi `messages` mendapat `reacts` dan `replyTo`. Statistik streak dan ringkasan mingguan membaca koleksi `events` per folder (tanpa indeks baru).

### Google Sheets (`DB_DRIVER=sheets`)
Tambahkan header baru di baris 1:

| Tab | Kolom baru |
| --- | --- |
| `tasks` | P = `labels`, Q = `links`, R = `remind` (setelah kolom O `reminded`) |
| `messages` | F = `reacts`, G = `replyTo` (setelah kolom E `createdAt`) |

Tanpa header ini, label, tautan, pengingat kustom, reaksi, dan balasan tidak tersimpan.

## 3. Cron

| Endpoint | Jadwal saran | Fungsi |
| --- | --- | --- |
| `GET /api/cron/reminders` | Tiap jam atau tiap pagi | Email pengingat tenggat. Sekarang menghormati pengingat kustom per tugas (0/1/2/3/7 hari sebelum tenggat). |
| `GET /api/cron/weekly` | Senin pagi | Email ringkasan mingguan per pengguna (tugas selesai, waktu fokus, terlambat, streak). Bila `GEMINI_API_KEY` ada, ditambah kalimat penyemangat dari Gemini. Tambahkan `?dry=1` untuk menghitung tanpa mengirim. |

Keduanya memakai header `Authorization: Bearer <CRON_SECRET>`. Email butuh `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` seperti pengingat sebelumnya.

## 4. Catatan keamanan dan batas

- Isi tugas atau chat yang dianalisis AI dikirim ke Google (Gemini API). Beri tahu pengguna bila kebijakan privasimu mengharuskannya.
- Chat AI mengirim judul, prioritas, tenggat, dan nama folder dari 30 tugas aktif pengguna ke Gemini sebagai konteks. Riwayat chat disimpan di localStorage perangkat, bukan di database.
- Pemakaian AI dibatasi 20 permintaan per 10 menit per pengguna (Chat AI, rencana, ringkasan, dan saran fokus berbagi batas yang sama) (di memori server; berlaku per instance).
- Tautan di tugas hanya menerima `http(s)`, dibuka dengan `rel="noopener noreferrer nofollow"`.
- Parameter `next` di halaman masuk/daftar hanya menerima jalur internal yang diawali `/`.
- Streak dan ringkasan mingguan membaca log per folder; untuk ribuan pengguna sebaiknya diganti dengan agregat tersimpan.

## 5. TodoFlow 2.0 — Productivity Studio

Halaman baru `/dashboard/productivity` menambahkan pusat produktivitas dengan tema dark premium:
- Smart Dashboard: ringkasan tugas, selesai, tertunda, terlambat, dan agenda mendatang dari ruang kerja yang dapat diakses pengguna.
- AI Task Planner: memakai endpoint AI yang sudah ada (`POST /api/ai`, action `plan`). Memerlukan `GEMINI_API_KEY` dan ruang kerja yang dapat diakses.
- Goals & Habit Tracker: target dan checklist kebiasaan disimpan lokal pada perangkat/browser melalui localStorage.
- Team Workload: ringkasan tugas aktif per penanggung jawab dari data tugas yang tersedia; halaman Beban Kerja lama tetap dipertahankan.
- Task Dependency: relasi prasyarat disimpan lokal pada perangkat/browser; belum memblokir perubahan status tugas di server.
- Notification Center: meminta izin notifikasi browser untuk perangkat saat ini. Push notification ketika aplikasi tertutup memerlukan konfigurasi Web Push/VAPID dan pengiriman dari server.
- Google Calendar: ekspor `.ics` yang dapat diimpor ke Google Calendar. Sinkronisasi dua arah otomatis memerlukan OAuth client dan callback Google Calendar API yang belum dikonfigurasi.
- Offline: target, habit, dan relasi lokal dapat dibuka tanpa koneksi; mutasi tugas dan data workspace server tetap memerlukan internet. Service worker yang ada tetap dipakai.

### Catatan integrasi lanjutan

Untuk sinkronisasi Google Calendar dua arah, siapkan OAuth consent screen, OAuth Client ID/Secret, redirect URI, serta penyimpanan refresh token terenkripsi per pengguna. Untuk push notification, siapkan VAPID keys, endpoint subscription, dan worker pengiriman push. Jangan menaruh secret di variabel `NEXT_PUBLIC_*`.

## 6. Mode Maintenance

Developer bisa mengunci seluruh aplikasi untuk pengguna saat pemeliharaan.

- **Menyalakan**: dashboard developer, tab **Sistem**, kartu **Mode maintenance** (pesan dan perkiraan selesai opsional). Atau lewat Terminal: `maint on <pesan>`, `maint off`, `maint`.
- **Efek**: semua halaman pengguna (landing, login, dashboard, docs, dst.) menampilkan halaman pemeliharaan, dan semua `/api/*` pengguna membalas `503`. Halaman memeriksa status tiap 15 detik dan kembali otomatis saat dimatikan.
- **Tetap terbuka**: `/developer/*` (termasuk Terminal), `/api/dev/*`, `/api/cron/*`, `/api/maintenance`, dan file statis.
- **Penyimpanan**: satu baris di koleksi/tab `alerts` (`kind=maintenance`, `target=none`). Tidak ada migrasi. Perubahan sampai ke semua instance dalam ±20 detik (cache 10 detik di middleware dan di server).
- **Darurat** (mis. database mati sehingga dashboard tidak bisa menyimpan): isi `MAINTENANCE_MODE=1` (opsional `MAINTENANCE_MESSAGE=...`) di `.env` lalu deploy ulang. Env selalu menang dan tidak membaca database.

### Perintah Terminal developer

| Perintah | Fungsi |
| --- | --- |
| `maint [on\|off] [pesan]` | Status / nyalakan / matikan maintenance |
| `stats`, `db`, `online` | Ringkasan data, database aktif, pengguna online |
| `users [kata]`, `user <email\|id>` | Cari pengguna, detail pengguna + folder + tugas |
| `kick <email\|id>` | Cabut semua sesi pengguna di semua perangkat |
| `deluser <email\|id> ya` | Hapus pengguna beserta datanya (wajib kata `ya`) |
| `ws [kata\|kode]`, `tasks <kode> [n]` | Daftar/detail folder, daftar tugas folder |
| `announce <pesan>` | Kirim alert ke semua pengguna |

Perintah tetap daftar putih (bukan shell). Hash password tidak pernah ditampilkan. Setiap perintah tercatat di log server.

## 7. Penghematan memori proses dan monitor API

- `lib/monitor.ts`: latensi memakai ring buffer berukuran tetap (global 500, per rute 32) tanpa `shift()`; bucket per menit disimpan 70 menit dan dibersihkan hanya saat menit baru; maksimal 120 rute, bila penuh rute paling sepi dibuang (rute baru tetap tercatat).
- `lib/logs.ts`: buffer log 150 entri (sebelumnya 300), detail maksimal 1200 karakter (sebelumnya 2000).
- `lib/limit.ts`: penyapuan entri kedaluwarsa paling sering tiap 30 detik, batas keras 5000 kunci.
- `lib/auth.ts`: cache versi sesi dibersihkan saat lebih dari 2000 pengguna.
- `lib/presence.ts`: jejak pengguna offline dihapus dari memori setelah `lastSeen` tersimpan di database.
- `GET /api/dev/monitor`: mengirim 100 log terbaru dengan detail dipangkas 600 karakter (sebelumnya sampai 300 log penuh, bisa ±700 KB per polling); pengukuran server di-cache 5 detik.
