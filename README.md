# Target 2027 · Kontrol Eksekusi Bebeking

Situs internal untuk memantau target 2027 Bebeking Kroya: omset mingguan, KPI per divisi, scorecard, checklist, gate kuartal, laporan WhatsApp, dan laporan keuangan owner.

- Tampilan: `public/` (HTML, CSS, JavaScript biasa tanpa framework)
- Server: `api/` (fungsi Node di Vercel), kode bersama di `lib/`
- Data disimpan di Vercel Blob (privat) sebagai satu berkas JSON

## Menjalankan di komputer sendiri

Butuh Node.js 20 atau lebih baru.

```
npm install
npm test
```

Untuk membuka situsnya di komputer sendiri, buat berkas `.local/dev.env` (berkas ini tidak ikut ke repo):

```
OWNER_PASSWORD=isi-minimal-12-karakter
TEAM_PASSWORD=isi-lain-minimal-12-karakter
LOCAL_STORE_FILE=.local/data.json
```

Lalu jalankan `npm run dev` dan buka http://localhost:4321. Data contoh bisa diisi dengan `node test/seed-local.mjs`.

## Kata sandi di situs asli

Kata sandi owner dan tim diisi di Environment Variables Vercel (`OWNER_PASSWORD`, `TEAM_PASSWORD`). Kata sandi, token, dan data isian tidak disimpan di repo ini.
