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
