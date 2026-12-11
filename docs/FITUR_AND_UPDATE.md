# TodoFlow: Daftar Fitur dan Update

Dokumen ini merangkum semua fitur yang ada di proyek (`download.zip`) beserta perubahan yang ditambahkan pada sesi pembaruan terakhir. Daftar fitur disusun dari kode sumber dan teks panduan di `src/content/panduan.ts`.

> Catatan: perubahan pada sesi ini belum dijalankan atau diuji di browser (folder `node_modules` tidak ada di zip). Jalankan `npm run build` dan uji manual sebelum dipakai.

---

## Bagian A0. Pembaruan v2.1 (belum diuji di browser)

| # | Update | Berkas utama |
| --- | --- | --- |
| 1 | **Tambah cepat bahasa natural.** Ketik `Rapat desain besok !tinggi #kerja @rina`: tenggat, prioritas, label, dan penanggung jawab terisi otomatis, dengan pratinjau "Terbaca otomatis". Mengerti `hari ini/besok/lusa`, `minggu depan`, nama hari (kemunculan berikutnya), `25/12`, `5 mei 2027`, `YYYY-MM-DD`. Bila tenggat dipilih manual, kata tanggal di judul tidak diubah. | `lib/quickadd.ts`, `components/Board.tsx` |
| 2 | **Urungkan hapus.** Hapus tugas menampilkan toast dengan tombol "Urungkan" selama 6 detik; DELETE baru dikirim setelahnya (atau segera bila halaman ditutup). Belum ada Tempat Sampah 30 hari. | `lib/toast.ts`, `components/Toaster.tsx`, `components/Board.tsx` |
| 3 | **Task Dependency ditegakkan di server.** Tugas tidak bisa dipindah ke "Sedang berjalan"/"Selesai" selama prasyaratnya belum selesai (HTTP 409 + pesan). Papan mengembalikan kartu dan menampilkan peringatan; konfeti hanya muncul bila server menerima. | `app/api/tasks/[id]/route.ts`, `components/Board.tsx` |
| 4 | **Langganan kalender (.ics).** Menu impor/ekspor memuat "Salin tautan langganan kalender". Tempel di Google/Apple Calendar, tugas aktif milikmu ikut diperbarui otomatis (sekitar 6 jam sekali). Token = HMAC dari ID pengguna dan versi sesi, jadi mengganti password atau mencabut sesi membuat tautan lama tidak berlaku. | `lib/feed.ts`, `app/api/calendar/link/route.ts`, `app/api/calendar/[uid]/[token]/route.ts`, `components/DataTools.tsx` |
| 5 | **AI pecah tugas.** Tombol "Pecah jadi langkah dengan AI" di kartu tugas menambah 3-7 langkah checklist beserta perkiraan menit (memakai batas 20 permintaan AI per 10 menit yang sama). | `app/api/ai/route.ts` (aksi `breakdown`), `components/TaskCard.tsx` |
| 7 | **Web Push.** Notifikasi sampai ke HP/PC walau TodoFlow ditutup: tugas baru, tugas selesai, @mention, pesan pribadi (hanya bila penerima offline), balasan Developer, dan pengingat tenggat dari cron. Saklar "Push saat aplikasi ditutup" ada di Pengaturan notifikasi. Langganan disimpan sebagai baris `alerts` (`kind=push`), tanpa kolom baru; langganan yang kedaluwarsa (404/410) dibuang otomatis; logout melepas langganan perangkat. | `lib/push.ts`, `lib/pushclient.ts`, `app/api/push/route.ts`, `lib/tasknotify.ts`, `app/api/cron/reminders/route.ts`, `components/NotifySettings.tsx` |
| 6 | **Libur otomatis streak.** Satu hari kosong tidak memutus streak bila sudah ada minimal 6 hari aktif sejak libur terakhir. | `lib/streak.ts` |

Koreksi dokumen: target, kebiasaan, dan dependency sebenarnya sudah tersimpan di server (event `goal`, `habit`, `habitlog`, `dep`), bukan di localStorage.

Belum dikerjakan: Tempat Sampah 30 hari, aksi massal, peran Penonton, Redis untuk presence/rate limit, 2FA, XP/level, dan analitik developer.

---

## Bagian A. Update sebelumnya

| # | Update | Berkas utama |
| --- | --- | --- |
| 1 | **Musik hanya untuk pengguna login.** Pemutar tidak tampil di beranda (`/`) maupun `/docs` bila belum login. Status login dicek ulang ke `/api/me` setelah login atau logout, jadi pemutar muncul atau hilang tanpa refresh dan lagu berhenti saat logout. Endpoint `/api/music` mengembalikan 401 untuk pengunjung yang belum masuk. | `components/MusicLoader.tsx`, `app/layout.tsx`, `app/api/music/route.ts` |
| 2 | **Kontak Developer permanen di Chat.** Setiap pengguna otomatis punya kontak "Developer" (lencana "Resmi") di urutan teratas. Tidak bisa dihapus: tombol hapus diganti ikon gembok, dan server menolak hapus, tolak, atau batalkan (403). | `lib/devchat.ts`, `app/api/chat/contacts/route.ts`, `app/api/chat/thread/[contactId]/route.ts`, `app/dashboard/chat/ChatHub.tsx` |
| 3 | **Inbox Developer.** Tab baru "Inbox" di dashboard developer: daftar pesan pengguna, isi percakapan, balas sebagai Developer (terkirim real-time), tanda dibaca (pengguna melihat centang biru), polling tiap 8 detik. | `components/DevInbox.tsx`, `app/api/dev/inbox/route.ts`, `components/DevDashboard.tsx` |
| 4 | **Tombol "Hubungi developer"** di bawah halaman `/docs`. Membuka chat Developer langsung (`/dashboard/chat?c=dev`), atau mengarahkan ke login lebih dulu. | `app/docs/page.tsx`, `ChatHub.tsx` |
| 5 | **Latar belakang chat bisa diubah.** Tombol ikon gambar di header percakapan: bawaan, 8 warna/gradasi, atau gambar sendiri (diperkecil otomatis, maks. 1280 px). Disimpan di perangkat (localStorage), berlaku untuk semua percakapan. | `app/dashboard/chat/ChatHub.tsx` |
| 6 | **Perbaikan panel musik saat YouTube tampil.** Tinggi panel mengikuti tinggi layar dikurangi video 200 px, seluruh panel bisa digulir, header "Musik gratis" menempel di atas, dan daftar lagu tidak lagi terjepit. | `components/MusicPlayer.tsx` |

---

## Bagian B. Daftar fitur lengkap

### 1. Akun dan keamanan
- Daftar dengan nama, email, dan password (minimal 6 karakter), dengan ikon mata untuk melihat password.
- Login dengan sesi 7 hari (cookie `httpOnly`, token JWT).
- Lupa password: token 8 karakter lewat email, berlaku 15 menit, lalu atur password baru.
- Pembatasan percobaan login, permintaan token, dan reset: 10 kali per 15 menit.
- Halaman `/dashboard` dilindungi middleware; pengguna tanpa sesi diarahkan ke login.
- Logout dari bilah bawah atau dari Pengaturan profil (dengan konfirmasi).
- Tautan masuk/daftar membawa tujuan (`?next=`) hanya untuk jalur internal.

### 2. Folder (ruang kerja)
- **Folder Pribadi**: dibuat otomatis saat daftar, tidak bisa dihapus, tanpa Chat.
- **Folder Tim**: dibuat sendiri atau diikuti lewat ID tim (8 karakter huruf besar dan angka).
- Visibilitas **Publik** (gabung satu klik) atau **Privat** (gabung lewat ID dan menunggu persetujuan admin).
- Template folder: Sprint software, Konten sosmed, Proyek skripsi, Acara/event, lengkap dengan tugas contoh, label, checklist, dan tenggat.
- Jelajahi grup publik (urut anggota terbanyak, maks. 30) dengan pencarian.
- Tautan undangan `/join/<ID>`: masuk atau daftar dulu, lalu otomatis bergabung atau mengirim permintaan.
- Buat ulang ID tim bila bocor (ID lama tidak berlaku untuk gabung).
- Pencarian dan filter folder (Semua, Pribadi, Tim) di Beranda.

### 3. Tim, role, dan persetujuan
- Role **Admin** dan **Anggota** dengan hak akses berbeda.
- Admin: ubah nama, deskripsi, visibilitas; ubah role; keluarkan anggota; hapus tim; setujui atau tolak permintaan gabung.
- Aturan: tim selalu punya minimal satu admin.
- Panel Anggota dengan status online, urut online lalu admin, serta email saat kursor diarahkan.
- Permintaan gabung: daftar "Perlu persetujuanmu" dan "Permintaan gabungmu" (bisa dibatalkan), lencana angka di menu Aplikasi, pengecekan otomatis tiap 20 detik.
- Keluar dari tim.

### 4. Papan tugas
- Tiga kolom: **Akan dikerjakan**, **Sedang berjalan**, **Selesai**. Pindah dengan seret-lepas atau lewat pilihan Status; di ponsel ada tab kolom.
- Tugas: judul, prioritas (Rendah, Sedang, Tinggi), tenggat dengan pemilih tanggal, penanggung jawab (folder tim), tanggal mulai.
- Kartu statistik yang bisa dipakai sebagai filter: Total, Aktif, Terlambat, Hari ini, Selesai. Bilah progres dan hitung mundur ke tenggat terdekat.
- Cari tugas (judul dan label), filter prioritas, filter label, dan urutan (awal, tenggat, prioritas, judul A–Z).
- Pintasan keyboard: `N` (tambah tugas), `/` (cari), `Esc` (hapus pencarian).
- Label warna (maks. 6), bisa ditulis cepat sebagai `#label` di judul.
- Tautan dan lampiran (maks. 10, hanya `http`/`https`).
- Tugas berulang: harian, mingguan, bulanan. Salinan berikutnya dibuat otomatis saat tugas selesai.
- Pengingat kustom: hari H dan besok (bawaan), hari tenggat, atau 1, 2, 3, 7 hari sebelumnya.
- Konfeti saat tugas diselesaikan (dilewati jika perangkat mengurangi animasi).
- Semua perubahan tersimpan otomatis dan tersinkron real-time ke anggota tim.

### 5. Kartu tugas
- **Timer** per tugas, dihitung di server sehingga angkanya sama untuk seluruh tim; durasi tercatat untuk Laporan.
- **Checklist** dengan progres; subtugas punya penanggung jawab dan tenggat (merah bila terlambat), penanggung jawab mendapat notifikasi.
- **Template checklist** per folder (simpan dan tambahkan sekaligus).
- **Komentar** dan riwayat aktivitas otomatis (pindah status, ubah tenggat, mulai timer, dan lainnya).
- **Mention @nama** di komentar dan chat grup, dengan notifikasi "Kamu disebut".
- **Mode Fokus (Pomodoro)**: 25/5, 50/10, 15/3; waktu fokus masuk Laporan, istirahat tidak dihitung; Spasi untuk mulai/jeda, Esc untuk keluar.

### 6. Tampilan data
- **Papan**, **Timeline** (bar dari Mulai ke Tenggat per bulan), **Kalender** (tenggat per tanggal, minggu mulai Senin, "+N lagi"), **Laporan** (waktu per anggota, per tugas, per hari; rentang 7 hari, 30 hari, Semua; ekspor CSV), **Beban kerja** (aktif, terlambat, jatuh tempo 7 hari, prioritas tinggi, selesai, waktu 7 hari; penanda "Padat"), dan **Chat** (khusus folder tim).
- **Hari Ini**: semua tugas dari semua folder dikelompokkan Terlambat, Hari ini, Besok, Minggu ini, Nanti.
- **Streak** harian (zona WIB), grafik 14 hari, dan lencana pencapaian.
- **Productivity Studio**: AI Task Planner, Agenda terdekat (smart scheduling), Goals Tracker, Habit Tracker, Task Dependency, Team Workload, pengaturan Notification Center, dan ekspor Google Calendar. Target, kebiasaan, dan relasi tugas (dependency) tersimpan di server sebagai event folder, jadi ikut berpindah antar perangkat.

### 7. Impor, ekspor, dan pencarian
- Impor tugas dari CSV (hingga 200 tugas; tanggal `YYYY-MM-DD` atau `DD/MM/YYYY`).
- Ekspor tugas ke CSV.
- Ekspor ke kalender `.ics` (Google Calendar, Apple Calendar, Outlook).
- Palet perintah `Ctrl/⌘ + K`: navigasi, ganti tema, pengaturan, keluar, dan pencarian judul/label tugas di semua folder (minimal 2 huruf).

### 8. Chat
- **Chat grup** (folder tim): real-time, maks. 1.000 karakter, 100 pesan terakhir dikelompokkan per hari, mention, reaksi emoji, balasan dengan kutipan, hapus pesan (admin bisa hapus pesan siapa pun), lencana pesan baru, batas 20 pesan per 10 detik.
- **Ringkas AI** di chat grup: merangkum 80 pesan terakhir menjadi ringkasan, keputusan, dan tindak lanjut.
- **Chat pribadi (teman)**: tambah teman lewat ID pengguna, terima atau tolak permintaan, batalkan permintaan, hapus teman (beserta riwayat chat). Daftar teman dengan pencarian, filter Semua dan Belum dibaca, status online dan terakhir online, indikator mengetik, centang terkirim dan dilihat, kirim optimistis dengan "Coba lagi" saat gagal, hapus pesan sendiri ("Pesan ini telah dihapus"), dan sinkron ulang setelah koneksi pulih.
- **Kontak Developer** permanen (lihat Bagian A).
- **Latar belakang chat** yang bisa diganti (lihat Bagian A).
- Halaman **Aplikasi** juga memuat daftar Teman (anggota semua timmu) dengan status online.

### 9. Status online dan real-time
- Online ditentukan dari koneksi SSE (`/api/presence`) yang terbuka; banyak tab diperlakukan sebagai satu pengguna, dengan jeda sekitar 8 detik sebelum offline.
- Satu koneksi pribadi membawa pesan chat, permintaan teman, tugas, dan alert dari developer.
- Penanda "Tersinkron langsung", "Menyambung ulang...", dan banner offline atau kembali online.

### 10. Notifikasi
- Pusat notifikasi: alert, suara, notifikasi sistem (lewat service worker), riwayat (maks. 100 terbaru), dan angka di judul tab.
- Kategori: chat pribadi, chat grup, teman, tugas dan grup, tenggat (terlambat, hari ini, besok; dicek tiap 10 menit).
- Halaman **Notifikasi** dengan tab riwayat dan **Update** (catatan pembaruan dari developer).
- Pengaturan: saklar suara, volume, tombol tes tiap jenis nada, saklar per kategori, dan mode **Jangan ganggu** dengan jam mulai dan selesai.
- Alert dari developer (ulang tahun, pengingat tidur, info): sekali kirim (berlaku 24 jam) atau harian pada jam tertentu.
- Pengingat tenggat dan ringkasan mingguan lewat email (butuh SMTP dan cron).

### 11. Asisten AI (Google Gemini)
- **Asisten AI di Papan**: ubah tujuan menjadi tugas, prioritas, label, checklist, dan tenggat; pilih mana yang ditambahkan.
- **Ringkas AI** di chat grup.
- **Saran fokus** di halaman Hari Ini (maks. 3 tugas beserta alasan).
- **Chat AI**: percakapan bebas yang mengetahui tugas dan folder pengguna, kartu saran tugas dengan tombol Tambah, jawaban muncul kata demi kata, riwayat disimpan di perangkat dan bisa dihapus.
- Pemakaian dibatasi 20 permintaan per 10 menit per pengguna; berganti ke model lain bila kuota habis (404 atau 429).

### 12. Pemutar musik
- Pemutar melayang di pojok kanan bawah, berada di root layout sehingga lagu tidak berhenti saat pindah halaman. **Hanya tampil untuk pengguna login** (lihat Bagian A).
- Sumber: **YouTube** (trending per negara, diputar penuh lewat IFrame Player), **Apple Music** (chart per negara, cuplikan 30 detik), **Dunia** (chart Deezer, cuplikan 30 detik), dan **Indie** (Jamendo dan Audius, lagu penuh).
- Pencarian lagu, pilih negara chart (12 negara), sebelumnya/berikutnya, seek, volume dan mute (tersimpan), serta kontrol layar kunci dan tombol media lewat Media Session.
- Bila `YOUTUBE_API_KEY` tidak ada, otomatis memakai chart Apple Music.

### 13. Beranda, navigasi, dan tampilan
- Beranda dashboard dengan sapaan, jumlah Folder, Tim, dan Pribadi, kartu pintasan (Hari Ini, Chat AI, dan lainnya).
- Bilah navigasi bawah: Beranda, Ruang kerja, Cari, Aplikasi, Akun saya.
- Halaman **Aplikasi**: persetujuan, ruang kerja (buka Papan, Timeline, Kalender, Laporan, Chat), Teman, Grup dan akun.
- Widget jam dan cuaca berdasarkan lokasi perangkat (suhu, terasa seperti, kelembapan, angin, prakiraan per jam, latar animasi sesuai cuaca).
- Tema Terang, Gelap, atau Sistem (tanpa kedip saat muat), tersimpan di perangkat.
- **Pengaturan profil**: ubah nama, warna avatar (5 pilihan), tema, notifikasi, daftar ruang kerja, pintasan keyboard, dan sesi.
- Halaman 404 beranimasi, notifikasi toast, dan dukungan `prefers-reduced-motion`.

### 14. Halaman publik
- Landing page dengan hero, papan mini beranimasi, kartu fitur interaktif, langkah memulai, FAQ, dan ajakan mendaftar.
- Halaman **/docs** (Panduan): tutorial langkah demi langkah dengan daftar isi, dan tombol "Hubungi developer".

### 15. Dashboard Developer (`/developer`)
- Login terpisah lewat `.env` (`DEV_USERNAME`, `DEV_PASSWORD`), sesi 4 jam, dengan batas 5 percobaan.
- **Ringkasan**: total pengguna, online, folder, tugas, pesan.
- **Pengguna**: daftar dan hapus pengguna (beserta folder pribadi, keanggotaan, permintaan, teman, dan chat).
- **Folder**: deteksi folder tidak terpakai (aturan hari) dan hapus massal dengan penilaian ulang di server.
- **Alert**: kirim alert ke semua atau satu pengguna (ulang tahun, tidur, info), sekali kirim atau harian.
- **Update**: tulis catatan pembaruan (versi, judul, daftar Baru, Perbaikan, Peningkatan) yang tampil di Notifikasi untuk semua pengguna dan dikirim real-time ke yang online.
- **Inbox**: balas pesan pengguna dari kontak Developer (lihat Bagian A).

### 16. Teknis dan konfigurasi
- Next.js App Router dengan TypeScript, penyimpanan data memakai Firestore atau Google Sheets (`DB_DRIVER=firestore | sheets`).
- Real-time lewat SSE, pembatas laju (rate limit) di memori, dan service worker untuk notifikasi sistem.
- Endpoint cron: `/api/cron/reminders` (email pengingat) dan `/api/cron/weekly` (ringkasan mingguan, `?dry=1` untuk uji tanpa kirim); keduanya memakai `CRON_SECRET`.

Variabel lingkungan yang dipakai:

| Kelompok | Variabel |
| --- | --- |
| Aplikasi dan sesi | `APP_URL`, `JWT_SECRET`, `CRON_SECRET` |
| Database | `DB_DRIVER`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY` |
| Developer | `DEV_USERNAME`, `DEV_PASSWORD`, `DEV_JWT_SECRET` |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`; EmailJS: `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID` (OTP), `EMAILJS_VERIFY_TEMPLATE_ID` (tautan aktivasi email), `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY` |
| AI | `GEMINI_API_KEY`, `GEMINI_MODEL` (opsional) |
| Musik | `YOUTUBE_API_KEY`, `JAMENDO_CLIENT_ID` |
| Web Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (opsional; buat kunci dengan `npx web-push generate-vapid-keys`) |

### 17. Batasan yang perlu diketahui
- Status online dan sebagian pembatas laju disimpan di memori proses; untuk banyak instance server perlu dipindah ke Redis.
- Kontak Developer menggunakan ID tetap `developer` (bukan akun di tabel pengguna), jadi tidak punya status online. Menghapus pengguna dari dashboard developer juga menghapus riwayat chat-nya dengan developer.
- Latar belakang chat, tema, warna avatar, pengaturan notifikasi, dan riwayat Chat AI hanya tersimpan di perangkat masing-masing.
- Lagu dari Apple Music dan Deezer hanya cuplikan 30 detik; lagu hit komersial penuh tidak tersedia gratis.


### 18. Lupa password dan ganti email
- **Lupa password:** email yang terdaftar menerima kode OTP 6 digit. Email yang belum terdaftar tidak dikirimi apa pun; pengguna langsung dipindah ke `/register` dengan kolom email sudah terisi. Kesempatan memasukkan email tidak terdaftar hanya 2 kali; percobaan ketiga mengunci browser itu (masuk, daftar, lupa dan reset password) 10 menit, lalu 30 menit bila terkunci lagi. Kunci disimpan di cookie bertanda tangan `fl`, dengan batas per IP sebagai cadangan.
- **Ganti email:** di Pengaturan, email baru tidak langsung dipakai. Tautan aktivasi (berlaku 30 menit) dikirim ke email baru dan halaman `/verify-email` mengaktifkannya lewat tombol. Email lama tetap berlaku sampai saat itu. Setelah aktif, semua sesi dicabut.
- **Google Sheets:** tambahkan header `pendingEmail`, `emailToken`, `emailExp` di kolom I, J, K tab `users`.
- **EmailJS:** buat satu template lagi dengan variabel `{{to_email}}`, `{{name}}`, `{{link}}`, `{{expires_in}}`, `{{app_name}}`, lalu isi ID-nya di `EMAILJS_VERIFY_TEMPLATE_ID`.


### 19. Setup Web Push
1. `npm install` (dependensi baru: `web-push`, `@types/web-push`).
2. Jalankan `npx web-push generate-vapid-keys`, isi `VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY` di `.env` (jangan memakai awalan `NEXT_PUBLIC_`), lalu deploy ulang. `VAPID_SUBJECT` opsional, contoh `mailto:kamu@domain.com`.
3. Jadwalkan `/api/cron/reminders` tiap jam agar pengingat tenggat lewat push tepat waktu.
4. Pengguna mengaktifkannya sendiri di Pengaturan, bagian Notifikasi. Di iPhone, TodoFlow harus dipasang ke Layar Utama dulu. Push hanya jalan lewat HTTPS.
5. Pengguna yang sedang online tidak dikirimi push (sudah menerima notifikasi di aplikasi), kecuali pengingat tenggat dari cron.
6. Catatan: baris langganan hidup di koleksi `alerts`, yang dibaca penuh (di-cache 30 detik). Untuk ribuan perangkat sebaiknya dipindah ke koleksi tersendiri.
