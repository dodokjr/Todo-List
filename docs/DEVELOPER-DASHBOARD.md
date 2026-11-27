# Dashboard Developer, Alert, dan Chat Teman

## 1. Aktifkan login Developer (lewat .env)
Tambahkan ke `.env`:

```
DEV_USERNAME=nama-developer
DEV_PASSWORD=password-yang-kuat
# Wajib di produksi (kunci penanda sesi; tanpa ini dashboard developer nonaktif):
DEV_JWT_SECRET=string-acak-panjang   # atau pakai JWT_SECRET yang sudah ada
```
Restart server, lalu masuk lewat form login biasa (`/login`, isi kolom Email dengan `DEV_USERNAME`) atau lewat **`/developer/login`**. Sesi berlaku 4 jam. Login dibatasi 5 percobaan per 15 menit per IP.

## 2. Fitur dashboard (`/developer`)
- **Ringkasan**: jumlah pengguna (dan yang online), folder, tugas, pesan, alert aktif.
- **Pengguna**: cari, salin ID, hapus pengguna (harus mengetik `HAPUS`). Yang ikut terhapus: akun, folder pribadi, keanggotaan, permintaan gabung, teman, dan chat pribadi. Grup tim tetap ada; bila admin/pemilik terakhir yang dihapus, anggota tertua dijadikan admin dan pemilik baru, dan grup tanpa anggota ikut dihapus.
- **Folder**: daftar semua folder dengan alasan "tidak terpakai": pemilik sudah dihapus, tanpa anggota, grup tim kosong (tanpa tugas & pesan), atau tanpa aktivitas lebih dari N hari (bisa diatur). Folder pribadi milik pengguna aktif tidak pernah ditandai. Server menilai ulang saat menghapus, jadi folder yang sudah aktif lagi dilewati. Catatan: folder tim yang baru dibuat dan belum berisi apa pun juga tampak "kosong" karena workspace belum punya tanggal dibuat, jadi periksa daftarnya sebelum menghapus.
- **Alert**: kirim ke semua pengguna atau satu pengguna.
  - Jenis: ulang tahun 🎂, pengingat tidur 🌙, info 📢 (judul & pesan bisa diubah; `{nama}` diganti nama penerima).
  - *Kirim sekarang*: pengguna online langsung melihat pop-up; yang offline melihatnya saat membuka aplikasi dalam 24 jam.
  - *Ulangi setiap hari pukul HH:MM* (misal pengingat tidur 22:00): muncul sekali per hari, mengikuti jam perangkat penerima, sampai alert dihapus.

## 3. Chat di bottom bar
Menu baru **Chat** (`/dashboard/chat`) di bottom bar, lengkap dengan lencana pesan/permintaan baru.
- Setiap pengguna punya **ID** (ditampilkan di halaman Chat, tombol salin). Tempel ID orang lain untuk menambahkannya.
- Penerima harus menerima permintaan dulu (atau, bila ia lebih dulu menambahkanmu, langsung berteman).
- Chat pribadi real-time, status online/terakhir online, pesan belum dibaca, hapus pesan sendiri, hapus teman (riwayat chat ikut terhapus).
- Real-time memakai koneksi SSE `/api/presence` yang sudah ada (tidak ada koneksi baru).

## 4. Tabel baru
- **Firestore**: koleksi `contacts`, `dms`, `alerts` dibuat otomatis.
- **Google Sheets** (`DB_DRIVER=sheets`): tambahkan 3 tab dengan header baris 1 persis:
  - `contacts`: `id, userA, userB, status, createdAt, seenA, seenB`
  - `dms`: `id, contactId, from, to, text, createdAt`
  - `alerts`: `id, kind, title, message, target, daily, createdAt, expiresAt`

## 5. Berkas baru / berubah
Baru: `lib/dev.ts, lib/devstats.ts, lib/folders.ts, lib/purge.ts, lib/chat.ts`, `app/api/dev/*`, `app/api/alerts`, `app/api/chat/*`, `app/developer/*`, `app/dashboard/chat`, `components/{DevLogin,DevDashboard,AlertCenter,ChatHub}.tsx`.
Berubah: `lib/types.ts, lib/db/{firestore,sheets}.ts, lib/presence.ts, middleware.ts, app/api/presence/route.ts, app/dashboard/layout.tsx, components/{BottomBar,PresenceBeacon}.tsx`.

Batasan: status online, alert real-time, dan pesan real-time disimpan di memori proses (sama seperti fitur presence yang sudah ada). Untuk banyak instance server, pindahkan bus/presence ke Redis.
