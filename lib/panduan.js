// Isi rujukan dari Panduan Eksekusi Mingguan & KPI 2027 (dokumen tim). Dikirim hanya ke sesi yang
// sudah masuk, tidak ditaruh di berkas statis publik.
export const PANDUAN = {
  siklus: [ // hlm 2
    ['Senin, rencanakan', 'Review mingguan: angka minggu lalu, status hijau/kuning/merah, 3 prioritas minggu ini per divisi.'],
    ['Selasa–Jumat, jalankan', 'Huddle harian sebelum buka, kunjungan & penawaran B2B, produksi, konten. Rabu cek setengah minggu.'],
    ['Sabtu–Minggu, panen', 'Puncak resto, acara, bazar. Leader shift jaga papan skor.'],
    ['Minggu, tutup & lapor', 'Finance menutup angka per kanal. PIC mengisi laporan mingguan dan mengirimnya sebelum review Senin.'],
  ],
  aturan: [ // hlm 2
    ['Satu sumber angka', 'Omset dari laporan kasir & daftar pesanan, bukan perkiraan lisan.'],
    ['Yang dinilai bulan berjalan', 'Satu minggu jelek bisa ditutup minggu berikutnya. Kekurangannya dibagi ke sisa minggu di bulan itu.'],
    ['Merah wajib bawa rencana', 'Apa yang diubah, siapa, selesai kapan.'],
    ['Kegiatan dulu, omset menyusul', 'Di Q1, kanal baru dinilai dari kunjungan, sampel, dan penawaran.'],
    ['Biaya mengikuti omset', 'Tambah orang atau alat hanya setelah pemicunya tercapai.'],
  ],
  ritme: [ // hlm 5
    ['Senin', 'Review mingguan', 'Review mingguan semua PIC (30–45 menit). Tetapkan 3 prioritas per divisi. Riyanti update daftar induk program, notulen terkirim maks. 24 jam.'],
    ['Selasa', 'Jalan', 'Kunjungan & penawaran B2B. Belanja bahan rutin. Marketing jadwalkan konten minggu ini. R&D kerjakan tahap menu yang sedang jalan.'],
    ['Rabu', 'Cek tengah minggu', 'Hilmi kirim omset Senin–Selasa vs target ke grup PIC. Kalau resto di bawah Rp22 jt/hari, Yahyan jalankan promo weekday yang sudah disiapkan.'],
    ['Kamis', 'Kunci akhir pekan', 'Pesanan Sabtu–Minggu dikunci (H-3 untuk order besar). Gunardi pastikan bahan & armada. Jadwal shift akhir pekan final.'],
    ['Jumat', 'Siap panen', 'Persiapan bazar/event. Konten promo akhir pekan tayang. Leader shift cek stok dan alat.'],
    ['Sabtu', 'Panen', 'Puncak resto, acara, dan bazar. Papan skor diupdate tiap tutup shift.'],
    ['Minggu', 'Tutup & lapor', 'Hilmi tutup angka per kanal & hitung target catch-up. Semua PIC kirim laporan mingguan ke grup sebelum review Senin.'],
  ],
  agenda: [ // hlm 5
    ['1', 'Angka minggu lalu · Hilmi', '5 menit', 'Omset total & per kanal vs target, kumulatif bulan & tahun, target catch-up minggu ini'],
    ['2', 'Putaran PIC · semua', '20 menit', 'Tiap PIC maks. 2 menit: angka utama, status, 1 hal berhasil, 1 kendala. Hijau tidak perlu dibahas panjang'],
    ['3', 'Merah & kendala · PIC terkait', '10 menit', 'Rencana perbaikan untuk yang merah: apa, siapa, selesai kapan. Butuh bantuan divisi lain diputuskan di sini'],
    ['4', 'Minggu ini · semua', '5 menit', '3 prioritas per divisi, acara/pesanan besar, momen kalender'],
    ['5', 'Penutup · Ghiyats', '5 menit', 'Keputusan yang diambil. Riyanti membacakan ulang daftar tugas'],
  ],
  disiplin: 'Laporan dibaca sebelum rapat, bukan dibacakan di rapat. Diskusi yang lebih dari 5 menit dipindah ke rapat kecil sesudahnya dengan orang yang terkait saja.',
  status: [ // hlm 12
    ['h', 'Hijau · ≥100%', 'Sesuai jalur. Cukup dilaporkan, tidak dibahas panjang.'],
    ['k', 'Kuning · 90–99%', 'Dipantau. PIC sebutkan 1 langkah untuk mengejar minggu ini.'],
    ['m', 'Merah · <90%', 'Wajib rencana perbaikan: apa, siapa, selesai kapan.'],
  ],
  eskalasi: [ // hlm 12
    ['Merah 1 minggu', 'PIC membawa rencana perbaikan di review Senin. Riyanti mencatat di daftar induk program.', 'PIC'],
    ['Merah 2 minggu berturut-turut', 'Rapat kecil dengan owner sesudah review. Bisa minta bantuan divisi lain atau alihkan anggaran promo.', 'Ghiyats'],
    ['Bulan ditutup merah', 'Dibahas di review bulanan tanggal 12. Rencana bulan berikutnya dikoreksi.', 'Ghiyats + semua PIC'],
    ['Kuartal di bawah jalur', 'Keputusan gate: Rem. Rekrut & pembelian alat ditahan, target kuartal berikutnya dikoreksi.', 'Ghiyats'],
  ],
  restoHarian: [ // hlm 4 (juta rupiah)
    ['Q1', '178,9', '25,6', '≥22,0', '≥30,3'], ['Q2', '184,6', '26,4', '≥22,0', '≥32,2'],
    ['Q3', '182,6', '26,1', '≥22,0', '≥31,5'], ['Q4', '190,2', '27,2', '≥22,0', '≥34,1'],
  ],
  restoCatatan: 'Senin–Kamis minimal Rp22 jt/hari (KPI scorecard). Sisa target minggu dikejar di Jumat–Minggu. Akhir pekan 2026 rata-rata sudah ±Rp26,7 jt, jadi weekday adalah pekerjaan rumah utama.',
  restoPendukung: [['Bill rata-rata', '≥Rp105 rb'], ['Bill per minggu', '±1.700–1.800'], ['Waktu saji (20 sampel)', '≤12 menit'], ['Komplain ditutup ≤24 jam', '100%'], ['Omset ojol', 'lapor terpisah']],
  b2b: [ // hlm 4
    ['Kunjungan calon klien (kantor, sekolah, instansi, RS, komunitas)', '7', '5', 'Daftar klien'],
    ['Sampel/tester dikirim', '10', '6', 'Daftar klien'],
    ['Penawaran tertulis terkirim', '4', '5', 'Daftar penawaran'],
    ['Follow-up penawaran ≤3 hari', '100%', '100%', 'Daftar penawaran'],
    ['Klien baru closing', '1–2', '2–3', 'Daftar pesanan'],
    ['Klien lama yang dihubungi ulang (repeat order)', '5', '10', 'Daftar klien'],
  ],
  b2bCatatan: 'Q1 per bulan: 30 kunjungan, 40 sampel, 15 penawaran (scorecard). Gate 2 (30 Jun): 25 klien sudah repeat order.',
  volume: [ // hlm 3
    ['Nasi box (rata-rata Rp30 rb/box)', '2.074 box · ±296/hari', '2.436 box · ±348/hari', '2.283 box · ±326/hari', '2.409 box · ±344/hari'],
    ['Katering (rata-rata Rp10 jt/acara)', '2,7 acara', '5,0 acara', '4,9 acara', '5,7 acara'],
    ['Event EO (rata-rata Rp25 jt/event)', '0,5 event', '0,9 event', '1,1 event', '1,2 event'],
    ['Bazar & OTR', '1 bazar + 5 hari OTR', '1 bazar + 6 hari OTR', '1–2 bazar + 6 hari OTR', '2 bazar + 6 hari OTR'],
  ],
  volumeCatatan: 'Asumsi harga rata-rata dipakai untuk membaca volume. Kalau harga rata-rata aktual berbeda, yang dikejar tetap rupiahnya, volumenya menyesuaikan.',
  kapasitas: 'Rata-rata nasi box 300–350/hari, tapi hari puncak bisa lewat 400. Pesanan besar dikunci H-3 supaya Saep bisa mengatur produksi. Koki tambahan dibuka kalau rata-rata ≥250 box/hari selama 4 minggu.',
  liburPanjang: 'Minggu libur panjang (Lebaran, Idul Adha, Natal) biasanya resto ramai tapi B2B sepi. Target minggu itu tetap, tapi Hilmi boleh menggeser porsi kanal: kekurangan B2B ditutup resto dan sebaliknya. Yang dijaga adalah total bulan.',
  rasioCatatan: 'Rasio belanja bahan mingguan hanya perkiraan HPP, karena stok berpindah antar minggu. Angka HPP resmi tetap dari laporan keuangan bulanan tanggal 10. Kalau rasio mingguan merah 2 minggu berturut-turut, Hilmi dan Yahyan cek harga supplier & porsi.',
  istilah: [
    ['catch-up', 'target minggu yang dinaikkan untuk menutup kekurangan bulan berjalan'],
    ['gate', 'keputusan lanjut/percepat/rem di akhir kuartal'],
    ['H-3', 'tiga hari sebelum acara'], ['PIC', 'penanggung jawab'], ['KPI', 'ukuran kinerja'],
  ],
  statusAngka: 'Usulan. Final setelah disahkan owner. Semua ambang KPI usulan dan bisa disesuaikan di review bulanan Januari.',
  // hlm 3, bagian 2: target per minggu per kanal (jt), seperti tercetak
  mingguan: [
    ['Resto Kroya (dine-in, take away, ojol)', 'Yahyan, Bayu, Neli', '178,9', '184,6', '182,6', '190,2', '9,6 M'],
    ['Nasi box & tumpeng', 'Sales B2B, Saep', '62,2', '73,1', '68,5', '72,3', '3,6 M'],
    ['Katering (prasmanan & rantangan)', 'Sales B2B, Saep', '27,2', '50,0', '49,5', '57,1', '2,4 M'],
    ['Kerja sama EO & event', 'Sales B2B', '11,7', '23,1', '26,6', '30,4', '1,2 M'],
    ['Stand bazar & OTR', 'Sales B2B, Gunardi', '27,2', '30,8', '38,0', '41,8', '1,8 M'],
    ['Keagenan & jastip', 'PIC Keagenan', '19,4', '23,1', '30,4', '34,2', '1,4 M'],
    ['Subtotal kanal baru (selain resto)', '', '147,8', '200,0', '213,0', '235,9', '10,4 M'],
    ['Total per minggu (realistis)', '', '326,7', '384,6', '395,7', '426,1', '20,0 M'],
    ['Total per kuartal', '', '4,2 M', '5,0 M', '5,2 M', '5,6 M', ''],
    ['Total per minggu (harapan, Rp24 M)', '', '388,9', '461,5', '479,3', '509,8', '24,0 M'],
  ],
  // hlm 2
  catatanAngka: 'Pembagian per kanal per kuartal di bagian 2 adalah usulan turunan dari target kanal tahunan di Paper Controlling. Total kuartal (4,2 / 5,0 / 5,2 / 5,6 M) tetap sama. Kalau owner menggeser porsi antar kanal, cukup ubah tabel bagian 2; target mingguan ikut menyesuaikan.',
  // hlm 7
  caraMenilai: 'Status dihitung dari kumulatif bulan berjalan dibanding target bulan berjalan sampai minggu itu, bukan dari satu minggu saja. Satu minggu yang kena libur atau hujan tidak langsung jadi merah.',
  angkaKosong: 'Angka yang masih kosong ([PIC Sales B2B], [PIC Keagenan], batas biaya per lead, angka awal agen aktif) diisi owner sebelum minggu pertama Januari. Semua ambang di halaman ini usulan dan bisa disesuaikan di review bulanan Januari.',
  // hlm 12
  kapanDikirim: 'Angka Hilmi masuk lebih dulu, laporan PIC menyusul, semuanya sebelum review Senin dimulai.',
};
