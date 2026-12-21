// Data rencana 2027 — SEMUA angka ditranskripsi dari dua dokumen sumber:
//   [P] Panduan Eksekusi Mingguan & KPI 2027 (13 hlm)
//   [B] Owner Brief Raker 2027 Rp20 M (14 hlm, OWNER ONLY · RAHASIA)
// Satuan uang: juta rupiah (jt). Angka yang ditandai "turunan" dihitung ulang dari tabel sumber
// dan diuji di test/plan.test.mjs agar cocok dengan angka di PDF setelah pembulatan.
//
// Data tim (dirakit oleh teamPlan di lib/access.js): boleh dilihat semua PIC ([B] hlm 13 "Dibuka ke tim" + seluruh isi [P]).
// PLAN_OWNER : hanya owner ([B] hlm 13 "Disimpan owner" + isi [B] lainnya).

export const CHANNELS = [
  { id: 'resto', nama: 'Resto Kroya', sub: 'dine-in, take away, ojol', pic: 'Yahyan, Bayu, Neli', inputs: ['dinein', 'takeaway', 'ojol'] },
  { id: 'nasibox', nama: 'Nasi box & tumpeng', sub: '', pic: 'Sales B2B, Saep', inputs: ['nasibox'] },
  { id: 'katering', nama: 'Katering', sub: 'prasmanan & rantangan', pic: 'Sales B2B, Saep', inputs: ['katering'] },
  { id: 'event', nama: 'Kerja sama EO & event', sub: '', pic: 'Sales B2B', inputs: ['event'] },
  { id: 'bazar', nama: 'Stand bazar & OTR', sub: '', pic: 'Sales B2B, Gunardi', inputs: ['bazar'] },
  { id: 'keagenan', nama: 'Keagenan & jastip', sub: '', pic: 'PIC Keagenan', inputs: ['keagenan'] },
];

// Kolom input laporan omset per kanal — [P] hlm 9 persiapan no. 2 (format laporan Hilmi)
export const INPUTS = [
  { id: 'dinein', nama: 'Dine-in', kanal: 'resto' },
  { id: 'takeaway', nama: 'Take away', kanal: 'resto' },
  { id: 'ojol', nama: 'Ojol', kanal: 'resto' },
  { id: 'nasibox', nama: 'Nasi box & tumpeng', kanal: 'nasibox' },
  { id: 'katering', nama: 'Katering', kanal: 'katering' },
  { id: 'event', nama: 'EO & event', kanal: 'event' },
  { id: 'bazar', nama: 'Bazar & OTR', kanal: 'bazar' },
  { id: 'keagenan', nama: 'Keagenan & jastip', kanal: 'keagenan' },
];

// Target per kanal per kuartal (jt), skenario realistis.
// Turunan: target mingguan [P] hlm 3 × hari kuartal ÷ 7, dibulatkan ke 50 jt terdekat;
// tiap kuartal & setahun cocok persis dengan total [P] hlm 3 (4,2 / 5,0 / 5,2 / 5,6 = 20 M).
export const QUARTER_TARGET = {
  resto: [2300, 2400, 2400, 2500], // 9,6 M
  nasibox: [800, 950, 900, 950], // 3,6 M
  katering: [350, 650, 650, 750], // 2,4 M
  event: [150, 300, 350, 400], // 1,2 M
  bazar: [350, 400, 500, 550], // 1,8 M
  keagenan: [250, 300, 400, 450], // 1,4 M
};

// Skenario harapan Rp24 M per kuartal. Turunan: baris "Total per minggu (harapan)" [P] hlm 3
// (388,9 / 461,5 / 479,3 / 509,8) × hari kuartal ÷ 7 → 5,0 / 6,0 / 6,3 / 6,7 M.
export const HARAPAN_QUARTER = [5000, 6000, 6300, 6700];

export const GATES = [
  { id: 'g1', nama: 'Gate 1', tanggal: '2027-03-31', kumulatif: 4200,
    syarat: [{ teks: 'Omset kumulatif ≥ Rp4,2 M', ukur: 'kumulatif', nilai: 4200 }, { teks: 'Omset kanal baru (selain resto) ≥ Rp1,9 M', ukur: 'baru', nilai: 1900 }],
    keputusan: 'Lanjut, percepat, atau rem.' },
  { id: 'g2', nama: 'Gate 2', tanggal: '2027-06-30', kumulatif: 9200,
    syarat: [{ teks: 'Omset kumulatif ≥ Rp9,2 M', ukur: 'kumulatif', nilai: 9200 }, { teks: '25 klien B2B sudah repeat order', ukur: 'klienRepeat', nilai: 25 }, { teks: '3.000 kontak WA pelanggan', ukur: 'wa', nilai: 3000 }],
    keputusan: 'Putuskan tambah koki & armada untuk Q3–Q4.' },
  { id: 'g3', nama: 'Gate 3', tanggal: '2027-09-30', kumulatif: 14400,
    syarat: [{ teks: 'Omset kumulatif ≥ Rp14,4 M', ukur: 'kumulatif', nilai: 14400 }, { teks: 'HPP sudah ≤ 64%', ukur: 'hpp', nilai: 64 }],
    keputusan: 'Siapkan stok & tim untuk acara akhir tahun.' },
  { id: 'final', nama: 'Final', tanggal: '2027-12-31', kumulatif: 20000,
    syarat: [{ teks: 'Omset setahun ≥ Rp20 M', ukur: 'kumulatif', nilai: 20000 }, { teks: 'Laba bersih ≥ 12%', ukur: 'laba', nilai: 12 }],
    keputusan: 'Bonus cair sesuai skema; raker 2028.' },
];

// Kalender 52 minggu — [P] hlm 10–11 (momen & fokus, target & kumulatif dicetak di PDF untuk pengujian).
// Bagian kuartal mengikuti pengelompokan di PDF (mg 1–13 Q1, 14–26 Q2, 27–39 Q3, 40–52 Q4).
export const WEEK_NOTES = [
  [1, 'Tahun Baru (1 Jan), Isra Mikraj (5 Jan). Kick-off: lembar komitmen divisi ditandatangani', 467, 0.47],
  [2, 'Review bulanan 12 Jan. Kunjungan B2B perdana: kantor, sekolah, instansi, RS', 327, 0.79],
  [3, 'Kunci menu & harga paket Ramadan (nasi box buka puasa, bukber, takjil)', 327, 1.12],
  [4, 'Tenggat posisi kunci terisi & terlatih (31 Jan)', 327, 1.45],
  [5, 'Imlek (cuti 5 Feb, libur 6 Feb) — long weekend. Promosi paket Ramadan dimulai', 327, 1.77],
  [6, 'Awal Ramadan ±9 Feb (tunggu penetapan Kemenag). Review bulanan 12 Feb', 327, 2.10],
  [7, 'Ramadan: bukber kantor & komunitas, nasi box buka puasa, bazar takjil', 327, 2.43],
  [8, 'Ramadan. Uji kapasitas dapur 400 box/hari harus lolos (28 Feb)', 327, 2.75],
  [9, 'Ramadan pekan terakhir: puncak bukber. Jadwal libur Lebaran tim dikunci', 327, 3.08],
  [10, 'Nyepi (8 Mar), Idul Fitri (10–11 Mar), cuti bersama 9 & 12 Mar. Arus mudik. Review bulanan digeser (tanggal dari owner)', 327, 3.41],
  [11, 'Cuti bersama 15 Mar, arus balik. Buka pemesanan halal bihalal', 327, 3.73],
  [12, 'Wafat Yesus Kristus (26 Mar, cuti 25 Mar), Paskah (28 Mar). Halal bihalal kantor', 327, 4.06],
  [13, 'Tutup Q1 (31 Mar) — Gate 1: kumulatif Rp4,2 M', 360, 4.42],
  [14, 'Halal bihalal instansi & sekolah. Musim hajatan Syawal', 385, 4.80],
  [15, 'Evaluasi kuartal Q1 (12 Apr). Komitmen Q2 diperbarui', 385, 5.19],
  [16, 'Musim hajatan: paket katering & tumpeng', 385, 5.57],
  [17, 'Hari Buruh (1 Mei). Promosi paket hajatan bulan Besar', 385, 5.96],
  [18, 'Kenaikan Yesus Kristus (6 Mei)', 385, 6.34],
  [19, 'Review bulanan 12 Mei. Pesanan hajatan bulan Besar (Dzulhijjah)', 385, 6.73],
  [20, 'Idul Adha (17 Mei), cuti 18–19 Mei, Waisak (20 Mei). Long week', 385, 7.11],
  [21, 'Puncak hajatan bulan Besar. Perpisahan & kenaikan kelas sekolah', 385, 7.50],
  [22, 'Hari Lahir Pancasila (1 Jun), Tahun Baru Islam (6 Jun)', 385, 7.88],
  [23, 'Masuk bulan Suro: hajatan biasanya sepi → geser fokus ke kantor & instansi', 385, 8.27],
  [24, 'Review bulanan 14 Jun (12 Jun hari Sabtu). Libur sekolah mulai', 385, 8.65],
  [25, 'Libur sekolah: paket keluarga & rombongan wisata', 385, 9.04],
  [26, 'Tutup H1 (30 Jun) — Gate 2: kumulatif Rp9,2 M, 3.000 kontak WA', 391, 9.43],
  [27, 'Libur sekolah. Siapkan paket masa orientasi sekolah', 396, 9.82],
  [28, 'Evaluasi kuartal Q2 (12 Jul). Tahun ajaran baru: nasi box sekolah', 396, 10.22],
  [29, 'Tahun ajaran baru: rapat komite & kegiatan sekolah', 396, 10.61],
  [30, 'Penawaran paket 17an ke RT/RW, desa, kantor', 396, 11.01],
  [31, 'Kunci pesanan 17an. Siapkan stand bazar Agustusan', 396, 11.40],
  [32, 'Review bulanan 12 Agu. Maulid Nabi (15 Agu). Lomba & bazar 17an dimulai', 396, 11.80],
  [33, 'HUT RI (17 Agu): puncak bazar, lomba & nasi box', 396, 12.20],
  [34, 'Acara tasyakuran Agustusan & pengajian Maulid', 396, 12.59],
  [35, 'Pengajian Maulid lanjutan. Evaluasi bazar Agustus', 396, 12.99],
  [36, 'Mulai penawaran acara akhir tahun ke instansi', 396, 13.38],
  [37, 'Review bulanan 13 Sep (12 Sep hari Minggu)', 396, 13.78],
  [38, 'Kunjungan ulang klien B2B repeat order', 396, 14.17],
  [39, 'Tutup Q3 (30 Sep) — Gate 3: kumulatif Rp14,4 M', 409, 14.58],
  [40, 'Siapkan stok, alat & tim untuk akhir tahun', 426, 15.01],
  [41, 'Evaluasi kuartal Q3 (12 Okt). Musim hajatan kembali: paket katering', 426, 15.43],
  [42, 'Penawaran rapat tutup tahun anggaran instansi', 426, 15.86],
  [43, 'Booking acara akhir tahun & tahun baru dibuka', 426, 16.29],
  [44, 'Kunci menu paket Nataru & tahun baru', 426, 16.71],
  [45, 'Review bulanan 12 Nov. Acara akhir tahun kantor & instansi', 426, 17.14],
  [46, 'Pengajian & arisan akhir tahun. Follow-up klien repeat order', 426, 17.57],
  [47, 'Kunci pesanan Desember (H-3 untuk order besar)', 426, 17.99],
  [48, 'Ujian akhir semester sekolah: nasi box rapat & kegiatan guru', 426, 18.42],
  [49, 'Raker 2028 (tanggal ditetapkan owner)', 426, 18.84],
  [50, 'Review bulanan 13 Des (12 Des hari Minggu). Libur semester: paket keluarga', 426, 19.27],
  [51, 'Cuti bersama 24 Des, Natal (25 Des), Isra Mikraj (26 Des)', 426, 19.70],
  [52, 'Tutup buku 31 Des: target Rp20 M. Evaluasi final 12 Jan 2028', 304, 20.00],
];

// ---------------------------------------------------------------------------------------------
// KPI mingguan per divisi — [P] hlm 6–7. Jenis aturan status:
//   gte  : hijau jika nilai ≥ g, kuning jika ≥ k, selain itu merah
//   lte  : hijau jika nilai ≤ g, kuning jika ≤ k, selain itu merah
//   pilih: pilihan teks yang masing-masing sudah punya warna
//   omset: dihitung otomatis dari omset kumulatif bulan berjalan (≥100 / 90–99 / <90)
//   b2b3 : kunjungan · sampel · penawaran (semua capai / 1 kurang / ≥2 kurang)
//   cpl  : biaya per lead dibanding batas owner (≤batas / +1–10% / >+10%)
//   hpp  : rasio belanja bahan vs target kuartal (≤target / +1–2 poin / >+2 poin)
//   wa   : kontak WA baru (≥120 / 100–119 / <100)
// Untuk pilih: nilai 'h','k','m' = hijau, kuning, merah.
// ---------------------------------------------------------------------------------------------
export const DIVISIONS = [
  { id: 'outlet', nama: 'Operasional outlet', pic: 'Yahyan, Bayu, Neli', kpi: [
    { id: 'omset', nama: 'Omset resto per minggu', star: true, target: 'Q1 179 · Q2 185 · Q3 183 · Q4 190 jt', aturan: { jenis: 'omset', kanal: ['resto'] }, sumber: 'Laporan kasir' },
    { id: 'weekday', nama: 'Omset Senin–Kamis per hari (rata-rata)', target: '≥ Rp22 jt', satuan: 'jt/hari', aturan: { jenis: 'gte', g: 22, k: 20 }, ambang: '≥22 · 20–21,9 · <20 jt', sumber: 'Laporan kasir' },
    { id: 'bill', nama: 'Bill rata-rata', target: '≥ Rp105 rb', satuan: 'rb', aturan: { jenis: 'gte', g: 105, k: 100 }, ambang: '≥105 · 100–104 · <100 rb', sumber: 'Laporan kasir' },
    { id: 'saji', nama: 'Waktu saji (20 sampel)', target: '≤ 12 menit', satuan: 'menit', aturan: { jenis: 'lte', g: 12, k: 15 }, ambang: '≤12 · 13–15 · >15', sumber: 'Catatan leader' },
  ] },
  { id: 'dapur', nama: 'Dapur central', pic: 'Saep', kpi: [
    { id: 'bahan', nama: 'Bahan siap sebelum buka', star: true, target: '7 dari 7 hari', satuan: 'hari', aturan: { jenis: 'hari' }, ambang: '7/7 · 6/7 · ≤5/7 (usulan situs untuk minggu 1 = 10 hari & minggu 52 = 5 hari: semua hari · kurang 1 · kurang ≥2)', sumber: 'Catatan produksi' },
    { id: 'waste', nama: 'Waste bahan', target: '≤ 2% dari belanja bahan', satuan: '%', aturan: { jenis: 'lte', g: 2, k: 3 }, ambang: '≤2% · 2,1–3% · >3%', sumber: 'Catatan produksi' },
    { id: 'h3', nama: 'Order besar dikunci H-3', target: '100%', satuan: '%', aturan: { jenis: 'gte', g: 100, k: 90, maks: 100 }, ambang: '100% · 90–99% · <90%', sumber: 'Daftar pesanan' },
    { id: 'tepat', nama: 'Nasi box diproduksi tepat jumlah & waktu', target: '100% pesanan', satuan: '%', aturan: { jenis: 'gte', g: 100, k: 95, maks: 100 }, ambang: '100% · 95–99% · <95%', sumber: 'Daftar pesanan' },
  ] },
  { id: 'rnd', nama: 'R&D menu', pic: 'Zaki, Yayan', kpi: [
    { id: 'tahap', nama: 'Tahap menu/paket baru sesuai jadwal', star: true, target: '1 menu baru per kuartal', aturan: { jenis: 'pilih', opsi: [['h', 'Sesuai jadwal'], ['k', 'Telat ≤ 1 minggu'], ['m', 'Telat > 1 minggu']] }, sumber: 'Daftar induk program' },
    { id: 'hppbox', nama: 'HPP paket nasi box', target: '≤ 55%', satuan: '%', aturan: { jenis: 'lte', g: 55, k: 58 }, ambang: '≤55% · 56–58% · >58%', sumber: 'Costing' },
    { id: 'porsi', nama: 'Porsi menu baru setelah launch', target: '≥ 10% omset resto dalam 60 hari', satuan: '%', aturan: { jenis: 'gte', g: 10, k: 7 }, ambang: '≥10% · 7–9% · <7%', sumber: 'Laporan kasir' },
  ] },
  { id: 'marketing', nama: 'Marketing', pic: 'Taya (organik), Ghiyats (iklan)', kpi: [
    { id: 'wa', nama: 'Kontak WA pelanggan baru', star: true, target: '≥ 120/minggu (3.000 per 30 Jun)', satuan: 'kontak', aturan: { jenis: 'gte', g: 120, k: 100 }, ambang: '≥120 · 100–119 · <100', sumber: 'Database pelanggan' },
    { id: 'lead', nama: 'Calon klien B2B diserahkan ke Sales', target: '≥ 15/minggu', satuan: 'calon', aturan: { jenis: 'gte', g: 15, k: 12 }, ambang: '≥15 · 12–14 · <12', sumber: 'Daftar klien' },
    { id: 'konten', nama: 'Konten tayang', target: '4/minggu', satuan: 'konten', aturan: { jenis: 'gte', g: 4, k: 3 }, ambang: '4 · 3 · ≤2', sumber: 'Akun media sosial' },
    { id: 'cpl', nama: 'Biaya per lead iklan', target: 'di bawah batas yang ditetapkan owner', satuan: 'rb/lead', aturan: { jenis: 'cpl' }, ambang: '≤batas · +1–10% · >+10%', sumber: 'Laporan iklan' },
  ] },
  { id: 'sales', nama: 'Sales B2B & event', pic: '[PIC Sales B2B]', picSetting: 'picSales', kpi: [
    { id: 'omset', nama: 'Omset nasi box + katering + event + bazar/OTR', star: true, target: 'Q1 128 · Q2 177 · Q3 183 · Q4 202 jt', aturan: { jenis: 'omset', kanal: ['nasibox', 'katering', 'event', 'bazar'] }, sumber: 'Daftar pesanan' },
    { id: 'aktivitas', nama: 'Kunjungan · sampel · penawaran', target: 'Q1 7 · 10 · 4 per minggu (Q2–Q4: 5 · 6 · 5)', aturan: { jenis: 'b2b3' }, ambang: 'semua capai · 1 kurang · ≥2 kurang', sumber: 'Daftar klien' },
    { id: 'dp', nama: 'Pesanan dengan DP ≥ 50%', target: '100%', satuan: '%', aturan: { jenis: 'gte', g: 100, k: 100, maks: 100 }, ambang: '100% · — · <100%', sumber: 'Daftar pesanan, Hilmi' },
  ] },
  { id: 'keagenan', nama: 'Keagenan & jastip', pic: '[PIC Keagenan]', picSetting: 'picKeagenan', kpi: [
    { id: 'omset', nama: 'Omset keagenan & jastip', star: true, target: 'Q1 19 · Q2 23 · Q3 30 · Q4 34 jt', aturan: { jenis: 'omset', kanal: ['keagenan'] }, sumber: 'Laporan penjualan' },
    { id: 'agen', nama: 'Agen/reseller yang order minggu ini', target: 'naik tiap bulan (angka awal ditetapkan Jan)', satuan: 'agen', aturan: { jenis: 'pilih', opsi: [['h', 'Naik'], ['k', 'Tetap'], ['m', 'Turun']] }, sumber: 'Laporan penjualan' },
    { id: 'ulang', nama: 'Order ulang agen lama', target: 'dicatat mingguan', aturan: { jenis: 'pilih', opsi: [['h', 'Naik'], ['k', 'Tetap'], ['m', 'Turun']] }, sumber: 'Laporan penjualan' },
  ] },
  { id: 'logistik', nama: 'Logistik & pembelian', pic: 'Gunardi', kpi: [
    { id: 'kirim', nama: 'Pengiriman tepat waktu', star: true, target: '≥ 98%', satuan: '%', aturan: { jenis: 'gte', g: 98, k: 95, maks: 100 }, ambang: '≥98% · 95–97% · <95%', sumber: 'Catatan kirim' },
    { id: 'telat', nama: 'Supplier datang telat', target: '0–1 kali/minggu', satuan: 'kali', aturan: { jenis: 'lte', g: 1, k: 2 }, ambang: '0–1 · 2 · ≥3', sumber: 'Catatan kirim' },
    { id: 'kosong', nama: 'Bahan kosong saat jam ramai', target: '0 kejadian', satuan: 'kejadian', aturan: { jenis: 'lte', g: 0, k: 1 }, ambang: '0 · 1 · ≥2', sumber: 'Laporan leader' },
    { id: 'catat', nama: 'Barang masuk tercatat hari yang sama', target: '100%', satuan: '%', aturan: { jenis: 'gte', g: 100, k: 95, maks: 100 }, ambang: '100% · 95–99% · <95%', sumber: 'Nota & sistem' },
  ] },
  { id: 'finance', nama: 'Finance', pic: 'Hilmi', kpi: [
    { id: 'laporan', nama: 'Laporan omset mingguan per kanal terkirim', star: true, target: 'sebelum review Senin', aturan: { jenis: 'pilih', opsi: [['h', 'Tepat'], ['k', 'Telat ≤ 1 hari'], ['m', 'Telat > 1 hari']] }, sumber: 'Laporan kasir' },
    { id: 'rasio', nama: 'Rasio belanja bahan ÷ omset (perkiraan HPP)', target: 'Q1 ≤66 · Q2 ≤65 · Q3 ≤64 · Q4 ≤63%', satuan: '%', aturan: { jenis: 'hpp', target: [66, 65, 64, 63] }, ambang: '≤target · +1–2 poin · >+2 poin', sumber: 'Nota pembelian' },
    { id: 'piutang', nama: 'Piutang B2B lewat 14 hari', target: 'Rp0', satuan: 'klien', aturan: { jenis: 'lte', g: 0, k: 1 }, ambang: '0 · 1 klien · ≥2 klien', sumber: 'Daftar piutang' },
    { id: 'kas', nama: 'Kas cadangan', target: '≥ 2 bulan biaya tetap', satuan: 'bulan', aturan: { jenis: 'gte', g: 2, k: 1.5 }, ambang: '≥2 bln · 1,5–2 bln · <1,5 bln', sumber: 'Laporan kas' },
  ] },
  { id: 'hr', nama: 'HR', pic: 'Riyanti', kpi: [
    { id: 'laporanpic', nama: 'Laporan mingguan PIC masuk tepat waktu', star: true, target: '100% tepat waktu (isi jumlah laporan PIC yang telat minggu ini; 0 = 100%)', satuan: 'laporan telat', aturan: { jenis: 'lte', g: 0, k: 1 }, ambang: '100% · 1 telat · ≥2 telat', sumber: 'Grup PIC' },
    { id: 'absen', nama: 'Keterlambatan & absen tanpa izin', target: '≤ 3 kejadian/minggu', satuan: 'kejadian', aturan: { jenis: 'lte', g: 3, k: 6 }, ambang: '≤3 · 4–6 · ≥7', sumber: 'Absensi' },
    { id: 'training', nama: 'Jadwal training SOP/WI berjalan', target: 'sesuai jadwal', aturan: { jenis: 'pilih', opsi: [['h', 'Sesuai jadwal'], ['k', 'Geser ≤ 1 minggu'], ['m', 'Geser > 1 minggu']] }, sumber: 'Daftar induk program' },
    { id: 'kosong', nama: 'Posisi kosong', target: '0 (setelah 31 Jan)', satuan: 'posisi', aturan: { jenis: 'lte', g: 0, k: 1, mulaiSetelah: '2027-01-31' }, ambang: '0 · 1 · ≥2', sumber: 'Data HR' },
  ] },
];

// Target kegiatan Sales B2B per minggu — [P] hlm 4
export const B2B_ACTIVITY = {
  q1: { kunjungan: 7, sampel: 10, penawaran: 4, closing: '1–2', repeat: 5 },
  q234: { kunjungan: 5, sampel: 6, penawaran: 5, closing: '2–3', repeat: 10 },
};

// Checklist mingguan per divisi — [P] hlm 8–9
export const CHECKLISTS = {
  outlet: [
    ['Tiap hari', 'Huddle sebelum buka; update papan skor tiap tutup shift'],
    ['Senin', 'Lapor omset resto, bill, waktu saji; pilih 1 fokus servis minggu ini'],
    ['Rabu', 'Kalau weekday di bawah Rp22 jt/hari, jalankan promo weekday (free delivery, bundling)'],
    ['Kamis', 'Jadwal shift akhir pekan final; cek reservasi & bukber/acara'],
    ['Minggu', 'Rekap komplain & penyelesaiannya; 20 sampel waktu saji'],
  ],
  dapur: [
    ['Tiap hari', 'Bahan siap sebelum buka; catat produksi & waste'],
    ['Senin', 'Terima daftar pesanan minggu ini dari Sales; susun rencana produksi'],
    ['Kamis', 'Kunci order besar akhir pekan (H-3); konfirmasi kebutuhan bahan ke Gunardi'],
    ['Sabtu', 'Produksi puncak: cek jumlah & jam siap tiap pesanan'],
    ['Minggu', 'Hitung waste mingguan; catat kendala alat'],
  ],
  rnd: [
    ['Senin', 'Lapor tahap menu baru (riset, trial, costing, sounding, launch)'],
    ['Selasa–Kamis', 'Trial resep; hitung HPP per porsi & per paket nasi box'],
    ['Jumat', 'Sounding resep ke tim dapur outlet (Yayan)'],
    ['Saat launch', 'Countdown bersama Marketing; pantau porsi penjualan 60 hari'],
    ['Minggu', 'Catat masukan pelanggan untuk menu yang sedang diuji'],
  ],
  marketing: [
    ['Senin', 'Lapor kontak WA baru, lead B2B, konten tayang, biaya per lead'],
    ['Selasa', 'Jadwal 4 konten minggu ini sesuai momen kalender'],
    ['Tiap hari', 'Kumpulkan kontak WA pelanggan (survei kepuasan, promo ulang tahun)'],
    ['Jumat', 'Konten promo akhir pekan & weekday minggu depan'],
    ['Minggu', 'Serahkan calon klien B2B ke Sales (min. 15)'],
  ],
  sales: [
    ['Senin', 'Lapor omset B2B, kunjungan, sampel, penawaran, piutang'],
    ['Selasa–Kamis', 'Kunjungan & kirim sampel; follow-up penawaran ≤3 hari'],
    ['Kamis', 'Kunci pesanan akhir pekan; DP ≥50% sudah masuk'],
    ['Jumat', 'Hubungi klien lama untuk repeat order'],
    ['Minggu', 'Update daftar klien & pipeline (calon → penawaran → closing)'],
  ],
  keagenan: [
    ['Senin', 'Lapor omset, agen aktif, order ulang'],
    ['Selasa', 'Kirim info stok, menu, & promo minggu ini ke agen'],
    ['Rabu–Jumat', 'Rekrut agen/reseller baru; bantu agen yang belum order'],
    ['Minggu', 'Rekap penjualan per agen; tagih yang belum lunas'],
  ],
  logistik: [
    ['Tiap hari', 'Barang masuk dicatat hari yang sama; cek bahan untuk jam ramai'],
    ['Senin', 'Lapor ketepatan kirim, supplier telat, bahan kosong'],
    ['Kamis', 'Siapkan bahan & armada untuk pesanan dan bazar akhir pekan'],
    ['Minggu', 'Evaluasi supplier; cari cadangan untuk yang sering telat'],
  ],
  finance: [
    ['Rabu', 'Kirim omset Senin–Selasa vs target ke grup PIC'],
    ['Minggu', 'Tutup omset per kanal; hitung target catch-up; rasio belanja bahan'],
    ['Senin', 'Buka review dengan angka; laporkan piutang & kas'],
    ['Tiap pesanan B2B', 'Cek DP ≥50% & pelunasan H-1 acara'],
    ['Minggu terakhir bulan', 'Siapkan bahan review bulanan tanggal 12'],
  ],
  hr: [
    ['Senin', 'Rekap laporan PIC; update daftar induk program; notulen ≤24 jam'],
    ['Selasa', 'Tindak lanjut keterlambatan & absen minggu lalu'],
    ['Rabu–Kamis', 'Jalankan jadwal training SOP/WI per posisi'],
    ['Jumat', 'Cek jadwal shift & kebutuhan orang untuk acara besar'],
    ['Minggu', 'Ingatkan PIC kirim laporan sebelum review Senin'],
  ],
  owner: [
    ['Senin', 'Pimpin review; putuskan yang merah 2 minggu'],
    ['Selasa–Jumat', 'Iklan berbayar; kunjungan bersama Sales untuk klien besar'],
    ['Minggu', 'Baca semua laporan PIC sebelum review'],
    ['Tanggal 12', 'Review bulanan; gate tiap akhir kuartal'],
  ],
};
export const CHECKLIST_NAMES = { owner: 'Owner · Ghiyats' };

// Program & tugas (daftar induk). pic kosong = belum disebut di dokumen sumber; isi di review Senin.
// sumber: rujukan halaman agar bisa dicek balik.
export const TASKS_TEAM = [
  // Persiapan sebelum minggu ke-1 — [P] hlm 9
  { id: 'prep1', grup: 'Persiapan sebelum minggu 1', judul: 'Tetapkan PIC Sales B2B & event dan PIC Keagenan; isi angka yang masih kosong di bagian 5 (batas biaya per lead, angka awal agen aktif)', pic: 'Ghiyats', due: '2026-12-31', sumber: 'Panduan hlm 7 & 9' },
  { id: 'prep2', grup: 'Persiapan sebelum minggu 1', judul: 'Format laporan omset per kanal (dine-in, take away, nasi box, katering, event, bazar & OTR, ojol, keagenan) siap dipakai', pic: 'Hilmi', due: '2026-12-31', sumber: 'Panduan hlm 9' },
  { id: 'prep3', grup: 'Persiapan sebelum minggu 1', judul: 'Grup PIC, daftar induk program, dan lembar scorecard mingguan siap', pic: 'Riyanti', due: '2026-12-31', sumber: 'Panduan hlm 9' },
  { id: 'prep4', grup: 'Persiapan sebelum minggu 1', judul: 'Papan skor harian terpasang di dapur & ruang tim', pic: 'Yahyan', due: '2026-12-31', sumber: 'Panduan hlm 9' },
  { id: 'prep5', grup: 'Persiapan sebelum minggu 1', judul: 'Daftar klien & daftar penawaran B2B dibuat (calon, sampel, penawaran, closing)', pic: 'PIC Sales B2B', due: '2026-12-31', sumber: 'Panduan hlm 9' },
  { id: 'prep6', grup: 'Persiapan sebelum minggu 1', judul: 'Lembar komitmen divisi ditandatangani di review mingguan pertama (kick-off minggu 1)', pic: 'Semua PIC', due: '2027-01-10', sumber: 'Panduan hlm 9 & 10' },
  // Milestone kalender — [P] hlm 10–11
  { id: 'm02', grup: 'Kuartal 1', judul: 'Kunjungan B2B perdana: kantor, sekolah, instansi, RS', pic: 'PIC Sales B2B (usulan)', due: '2027-01-17', sumber: 'Panduan hlm 10, mg 2' },
  { id: 'm03', grup: 'Kuartal 1', judul: 'Kunci menu & harga paket Ramadan (nasi box buka puasa, bukber, takjil)', pic: '', due: '2027-01-24', sumber: 'Panduan hlm 10, mg 3' },
  { id: 'm04', grup: 'Kuartal 1', judul: 'Posisi kunci terisi & terlatih (tenggat 31 Jan)', pic: 'Riyanti (usulan)', due: '2027-01-31', sumber: 'Panduan hlm 7 & 10, mg 4' },
  { id: 'm05', grup: 'Kuartal 1', judul: 'Promosi paket Ramadan dimulai', pic: '', due: '2027-02-07', sumber: 'Panduan hlm 10, mg 5' },
  { id: 'm08', grup: 'Kuartal 1', judul: 'Uji kapasitas dapur 400 box/hari harus lolos', pic: 'Saep (usulan)', due: '2027-02-28', sumber: 'Panduan hlm 10, mg 8; Brief hlm 6' },
  { id: 'm09', grup: 'Kuartal 1', judul: 'Jadwal libur Lebaran tim dikunci', pic: '', due: '2027-03-07', sumber: 'Panduan hlm 10, mg 9' },
  { id: 'm10', grup: 'Kuartal 1', judul: 'Tetapkan tanggal review bulanan Maret (digeser karena Lebaran)', pic: 'Ghiyats', due: '2027-03-14', sumber: 'Panduan hlm 10, mg 10' },
  { id: 'm11', grup: 'Kuartal 1', judul: 'Buka pemesanan halal bihalal', pic: '', due: '2027-03-21', sumber: 'Panduan hlm 10, mg 11' },
  { id: 'm15', grup: 'Kuartal 2', judul: 'Evaluasi kuartal Q1 (12 Apr); komitmen Q2 diperbarui', pic: 'Ghiyats + semua PIC', due: '2027-04-12', sumber: 'Panduan hlm 10, mg 15' },
  { id: 'm17', grup: 'Kuartal 2', judul: 'Promosi paket hajatan bulan Besar', pic: '', due: '2027-05-02', sumber: 'Panduan hlm 10, mg 17' },
  { id: 'm23', grup: 'Kuartal 2', judul: 'Masuk bulan Suro: geser fokus ke kantor & instansi', pic: '', due: '2027-06-13', sumber: 'Panduan hlm 10, mg 23' },
  { id: 'm27', grup: 'Kuartal 3', judul: 'Siapkan paket masa orientasi sekolah', pic: '', due: '2027-07-11', sumber: 'Panduan hlm 11, mg 27' },
  { id: 'm28', grup: 'Kuartal 3', judul: 'Evaluasi kuartal Q2 (12 Jul)', pic: 'Ghiyats + semua PIC', due: '2027-07-12', sumber: 'Panduan hlm 11, mg 28' },
  { id: 'm30', grup: 'Kuartal 3', judul: 'Penawaran paket 17an ke RT/RW, desa, kantor', pic: '', due: '2027-08-01', sumber: 'Panduan hlm 11, mg 30' },
  { id: 'm31', grup: 'Kuartal 3', judul: 'Kunci pesanan 17an; siapkan stand bazar Agustusan', pic: '', due: '2027-08-08', sumber: 'Panduan hlm 11, mg 31' },
  { id: 'm35', grup: 'Kuartal 3', judul: 'Evaluasi bazar Agustus', pic: '', due: '2027-09-05', sumber: 'Panduan hlm 11, mg 35' },
  { id: 'm36', grup: 'Kuartal 3', judul: 'Mulai penawaran acara akhir tahun ke instansi', pic: '', due: '2027-09-12', sumber: 'Panduan hlm 11, mg 36' },
  { id: 'm38', grup: 'Kuartal 3', judul: 'Kunjungan ulang klien B2B repeat order', pic: 'PIC Sales B2B (usulan)', due: '2027-09-26', sumber: 'Panduan hlm 11, mg 38' },
  { id: 'm40', grup: 'Kuartal 4', judul: 'Siapkan stok, alat & tim untuk akhir tahun', pic: '', due: '2027-10-10', sumber: 'Panduan hlm 11, mg 40; Brief hlm 14' },
  { id: 'm41', grup: 'Kuartal 4', judul: 'Evaluasi kuartal Q3 (12 Okt)', pic: 'Ghiyats + semua PIC', due: '2027-10-12', sumber: 'Panduan hlm 11, mg 41' },
  { id: 'm42', grup: 'Kuartal 4', judul: 'Penawaran rapat tutup tahun anggaran instansi', pic: '', due: '2027-10-24', sumber: 'Panduan hlm 11, mg 42' },
  { id: 'm43', grup: 'Kuartal 4', judul: 'Booking acara akhir tahun & tahun baru dibuka', pic: '', due: '2027-10-31', sumber: 'Panduan hlm 11, mg 43' },
  { id: 'm44', grup: 'Kuartal 4', judul: 'Kunci menu paket Nataru & tahun baru', pic: '', due: '2027-11-07', sumber: 'Panduan hlm 11, mg 44' },
  { id: 'm47', grup: 'Kuartal 4', judul: 'Kunci pesanan Desember (H-3 untuk order besar)', pic: '', due: '2027-11-28', sumber: 'Panduan hlm 11, mg 47' },
  { id: 'm49', grup: 'Kuartal 4', judul: 'Raker 2028 (tanggal ditetapkan owner)', pic: 'Ghiyats', due: '2027-12-12', sumber: 'Panduan hlm 11, mg 49' },
  { id: 'm46', grup: 'Kuartal 4', judul: 'Follow-up klien repeat order', pic: '', due: '2027-11-21', sumber: 'Panduan hlm 11, mg 46' },
  { id: 'm52', grup: 'Kuartal 4', judul: 'Tutup buku 31 Des', pic: '', due: '2027-12-31', sumber: 'Panduan hlm 11, mg 52' },
  { id: 'm53', grup: 'Kuartal 4', judul: 'Evaluasi final 2027 (12 Jan 2028)', pic: '', due: '2028-01-12', sumber: 'Panduan hlm 11, mg 52' },
  // Menu baru per kuartal — [P] hlm 6 (KPI R&D)
  { id: 'rnd1', grup: 'R&D menu', judul: 'Menu/paket baru Q1 diluncurkan', pic: 'Zaki, Yayan', due: '2027-03-31', sumber: 'Panduan hlm 6' },
  { id: 'rnd2', grup: 'R&D menu', judul: 'Menu/paket baru Q2 diluncurkan', pic: 'Zaki, Yayan', due: '2027-06-30', sumber: 'Panduan hlm 6' },
  { id: 'rnd3', grup: 'R&D menu', judul: 'Menu/paket baru Q3 diluncurkan', pic: 'Zaki, Yayan', due: '2027-09-30', sumber: 'Panduan hlm 6' },
  { id: 'rnd4', grup: 'R&D menu', judul: 'Menu/paket baru Q4 diluncurkan', pic: 'Zaki, Yayan', due: '2027-12-31', sumber: 'Panduan hlm 6' },
  // Review bulanan Maret: tanggal digeser karena Lebaran, ditetapkan owner (Pengaturan) — [P] hlm 10, mg 10
  { id: 'rvMar', grup: 'Review bulanan', judul: 'Review bulanan Maret (tanggal digeser karena Lebaran)', pic: 'Ghiyats + semua PIC', due: '', sumber: 'Panduan hlm 10, mg 10' },
  // Review bulanan — [P] hlm 9 (owner: tanggal 12) & kalender hlm 10–11
  ...[
    ['2027-01-12', 'Januari'], ['2027-02-12', 'Februari'], ['2027-05-12', 'Mei'], ['2027-06-14', 'Juni (12 Jun hari Sabtu)'],
    ['2027-08-12', 'Agustus'], ['2027-09-13', 'September (12 Sep hari Minggu)'], ['2027-11-12', 'November'],
    ['2027-12-13', 'Desember (12 Des hari Minggu)'],
  ].map(([d, b], i) => ({ id: 'rv' + (i + 1), grup: 'Review bulanan', judul: 'Review bulanan ' + b, pic: 'Ghiyats + semua PIC', due: d, sumber: 'Panduan hlm 9–11' })),
];

// ---------------------------------------------------------------------------------------------
// OWNER ONLY — tidak pernah dikirim ke sesi tim.
// ---------------------------------------------------------------------------------------------
export const PLAN_OWNER = {
  baseline: { // [B] hlm 3 (Rp jt)
    sep: { omset: 639.0, hpp: 451.5, labaKotor: 187.5, opex: 122.0, laba: 65.5 },
    okt: { omset: 675.0, hpp: 450.8, labaKotor: 224.2, opex: 148.1, laba: 76.0 },
    omset2026: 7900, laba2026: 800, hppBebekOkt: 178.6, marketingOkt: 7.8,
  },
  skenario: { // [B] hlm 5 (Rp jt)
    kanal: [
      ['Resto Kroya', 8600, 9600, 10800], ['Nasi box & tumpeng', 2400, 3600, 4200], ['Katering', 1200, 2400, 3000],
      ['EO & event', 600, 1200, 1800], ['Bazar & OTR', 700, 1800, 2400], ['Jastip & lain-lain', 500, 1400, 1800],
    ],
    total: [14000, 20000, 24000],
    vs2026: ['+77%', '+153%', '+204%'],
    dipakai: ['Biaya tetap & hiring', 'Diumumkan ke tim', 'Pemicu bonus ekstra'],
  },
  proforma: { // [B] hlm 7 (Rp jt)
    kolom: ['Dasar', 'Realistis', 'Harapan'],
    omset: [14000, 20000, 24000], hppPct: [65, 63, 61], hpp: [9100, 12600, 14640],
    labaKotor: [4900, 7400, 9360], opex: [3640, 5000, 6000], opexPct: [26, 25, 25],
    laba: [1260, 2400, 3360], labaPct: [9, 12, 14],
    ditahan: [252, 480, 672],
    // pembagian laba: 20% ditahan, sisa dibagi pemegang ([B] hlm 7)
    pembagian: { ditahan: 0.2, pemegang: [['Ghiyats', 0.7, [705.6, 1344, 1881.6]], ['Buhuril', 0.3, [302.4, 576, 806.4]]] },
  },
  unit: [ // [B] hlm 6 — asumsi unit sebelum dikalibrasi
    ['Resto', 800, 'Bill rata-rata Rp105 rb', '±250 bill/hari (Jan–Sep: ±218)'],
    ['Nasi box', 300, 'Rp30 rb per box', '±10.000 box/bulan ≈ 385 box per hari kerja'],
    ['Katering', 200, 'Rp10 jt per acara (±300 pax)', '±20 acara/bulan ≈ 5 per minggu'],
    ['EO & event', 100, 'Rp25 jt per event', '4 event/bulan'],
    ['Bazar & OTR', 150, 'Bazar Rp10 jt × 6 + OTR Rp3,5 jt × 26 hari', '6 bazar/bulan + OTR hampir tiap hari'],
    ['Jastip & lain', 117, '±Rp4,5 jt per hari', 'Model jastip perlu didefinisikan dulu'],
  ],
  bep: [ // [B] hlm 8
    ['Okt 2026', 'Rp446 jt', 'BEP per bulan = biaya ops Rp148 jt ÷ margin kotor 33,2%. Omset Rp675 jt → margin of safety 34%.'],
    ['2027 realistis', 'Rp1,13 M', 'BEP jika biaya ops Rp417 jt/bln & margin kotor 37%. Target Rp1,67 M/bln → margin of safety 32%.'],
    ['Bahaya', '3%', 'Margin of safety jika omset hanya skenario dasar (Rp1,17 M/bln) tapi biaya sudah dipasang untuk Rp20 M.'],
  ],
  gate1Dasar: 1300, // [B] hlm 14: kanal baru di bawah Rp1,3 M di Gate 1 → mode dasar
  // Teks halaman owner. Disimpan di server (bukan di berkas statis public/) supaya label owner-only
  // tidak bisa dibaca dari sumber halaman oleh akun tim atau orang luar.
  ui: {
    banner: 'Halaman ini hanya dikirim ke sesi owner. Jangan sebut skenario dasar di depan tim: angka terendah yang mereka dengar akan jadi target mereka (Brief hlm 13).',
    skenarioNama: ['Dasar (budget)', 'Realistis (diumumkan)', 'Harapan (bonus ekstra)'],
    gate1Teks: 'Owner only: kanal baru minimal Rp1,3 M; di bawah itu → mode dasar (tahan rekrut & unit OTR)',
    gate1Aman: 'tidak perlu mode dasar',
    gate1Dasar: 'MASUK MODE DASAR: tahan rekrut & unit OTR',
    proformaCatatan: 'Angka dihitung dari persen di Brief hlm 7 (Brief mencetak versi dibulatkan, mis. 14,6 M). Realistis = laba 3× lipat 2026, dengan syarat HPP turun ke 63%. Kolom aktual: 20% laba ditahan, sisa dibagi 70/30 (ilustrasi dari laba aktual; kalau rugi tidak ada pembagian).',
    capexAturan: ['Sumber dana: laba ditahan 20% (realistis ±Rp480 jt di 2027) + [modal owner].', 'Target payback tiap investasi ≤12 bulan.', 'Capex dari laba ditahan memengaruhi dividen bersama. Sepakati dulu dengan Buhuril sebelum diumumkan.'],
    capexSumber: 'Brief hlm 9',
    // Judul & label halaman owner (tidak ditulis di berkas publik)
    teks: {'judul': 'Owner only · rahasia', 'progres': 'Progres terhadap tiga skenario', 'labaRugi': 'Laba rugi bulanan (dari laporan keuangan tgl 10)', 'proforma': 'Proforma laba rugi 2027 vs aktual', 'kanal': 'Tiga skenario per kanal', 'bep': 'Break-even & operating leverage', 'unit': 'Asumsi unit (sebelum dikalibrasi)', 'risiko': 'Risk register', 'duaLapis': 'Dua lapis informasi', 'dibuka': 'Dibuka ke tim', 'disimpan': 'Disimpan owner', 'ditahan': 'Laba ditahan', 'dividen': 'Dividen', 'capex': 'Aturan capex', 'kolomSkenario':['Dasar', 'Realistis', 'Harapan']},
    tugasCatatan: 'Keputusan owner dan capex ada di Program & tugas (kelompok "Keputusan owner (raker)" dan "Capex (dikeluarkan per gate)"), ditandai 🔒.',
  },
  risiko: [ // [B] hlm 10
    ['Pesaing murah gerus traffic resto', 'Tinggi', 'Sedang', 'Tidak perang harga; jaga kualitas, layanan, konten', 'Taya, Yahyan'],
    ['Kanal baru lambat jalan', 'Sedang', 'Tinggi', 'PIC ditunjuk 5 Des; gate Q1; mode dasar', 'Ghiyats'],
    ['Dapur kewalahan saat order besar', 'Sedang', 'Tinggi', 'Order dikunci H-3, batas box per hari', 'Saep'],
    ['Rasa turun saat volume naik', 'Sedang', 'Tinggi', 'SOP resep, uji sampel harian, QC per batch', 'Saep, Zaki'],
    ['Piutang B2B / instansi macet', 'Sedang', 'Tinggi', 'DP ≥50%, tempo maks 14 hari, limit kredit', 'Hilmi'],
    ['Harga bebek naik', 'Sedang', 'Tinggi', 'Kesepakatan harga 2 supplier, review HPP bulanan', 'Hilmi, Yahyan'],
    ['Biaya naik sebelum omset', 'Sedang', 'Tinggi', 'Step cost, persetujuan per gate', 'Ghiyats'],
  ],
  rahasia: ['Skenario dasar Rp14 M', 'Laba dalam rupiah & dividen', 'Asumsi unit sebelum dikalibrasi', 'Budget capex & marketing', 'Detail bonus sampai final'],
  dibuka: ['Rp20 M realistis & Rp24 M harapan', 'Target per kanal, kuartal, divisi', 'HPP & laba bersih dalam persen', 'SMART, RACI, 90 hari, ritme', 'Bahwa ada reward kalau tercapai'],
};

export const TASKS_OWNER = [
  // Delapan keputusan owner — [B] hlm 11
  { id: 'k1', grup: 'Keputusan owner (raker)', judul: 'Angka final per kanal & divisi — pakai deck tim atau revisi', pic: 'Ghiyats', due: '2026-11-27', sumber: 'Brief hlm 11: dikunci sebelum & saat raker 27 Nov 2026 (hlm 12)' },
  { id: 'k2', grup: 'Keputusan owner (raker)', judul: 'PIC kanal baru — tunjuk internal atau rekrut', pic: 'Ghiyats', due: '2026-12-05', sumber: 'Brief hlm 11' },
  { id: 'k3', grup: 'Keputusan owner (raker)', judul: 'Skema reward — bonus tim di 100% & harapan, komisi sales [__%]', pic: 'Ghiyats', due: '2026-11-27', sumber: 'Brief hlm 11: dikunci sebelum & saat raker 27 Nov 2026 (hlm 12)' },
  { id: 'k4', grup: 'Keputusan owner (raker)', judul: 'Budget marketing — Okt baru 1,2% omset', pic: 'Ghiyats', due: '2026-11-27', sumber: 'Brief hlm 11: dikunci sebelum & saat raker 27 Nov 2026 (hlm 12)' },
  { id: 'k5', grup: 'Keputusan owner (raker)', judul: 'Capex & sumber dana — bicarakan dengan Buhuril', pic: 'Ghiyats', due: '2026-11-27', sumber: 'Brief hlm 9 & 11: dikunci sebelum & saat raker 27 Nov 2026 (hlm 12)' },
  { id: 'k6', grup: 'Keputusan owner (raker)', judul: 'Kebijakan B2B — DP ≥50%, tempo maks 14 hari', pic: 'Ghiyats', due: '2026-11-27', sumber: 'Brief hlm 11: dikunci sebelum & saat raker 27 Nov 2026 (hlm 12)' },
  { id: 'k7', grup: 'Keputusan owner (raker)', judul: 'Laporan per kanal — akun pendapatan baru di COA mulai Jan', pic: 'Ghiyats', due: '2027-01-01', sumber: 'Brief hlm 11' },
  { id: 'k8', grup: 'Keputusan owner (raker)', judul: 'Sikap harga — tidak ikut perang harga dengan pesaing baru', pic: 'Ghiyats', due: '2026-11-27', sumber: 'Brief hlm 11: dikunci sebelum & saat raker 27 Nov 2026 (hlm 12)' },
  // Capex kanal baru — [B] hlm 9 (estimasi rupiah masih kosong di dokumen: isi dari penawaran vendor)
  { id: 'c1', grup: 'Capex (dikeluarkan per gate)', judul: 'Peralatan katering (chafing dish, tenda, meja saji) — Katering & EO — estimasi Rp[__]', pic: 'Ghiyats', due: '2027-01-31', sumber: 'Brief hlm 9 (Jan 2027)' },
  { id: 'c2', grup: 'Capex (dikeluarkan per gate)', judul: 'Kapasitas dapur central (kompor, rice cooker, freezer) — Nasi box & katering — estimasi Rp[__]', pic: 'Ghiyats', due: '2027-02-28', sumber: 'Brief hlm 9 (Feb 2027)' },
  { id: 'c3', grup: 'Capex (dikeluarkan per gate)', judul: 'Unit OTR (booth / gerobak / kendaraan) — Bazar & OTR — setelah Gate 1', pic: 'Ghiyats', due: '', sumber: 'Brief hlm 9 (setelah Gate 1)' },
  { id: 'c4', grup: 'Capex (dikeluarkan per gate)', judul: 'Armada antar (beli atau sewa) — semua kanal B2B — sesuai volume', pic: 'Ghiyats', due: '', sumber: 'Brief hlm 9 (sesuai volume)' },
  { id: 'c5', grup: 'Capex (dikeluarkan per gate)', judul: 'Orang baru: sales B2B, tim event, koki produksi — Rp[__]/bln, bertahap Jan–Jun', pic: 'Ghiyats', due: '2027-06-30', sumber: 'Brief hlm 9 (bertahap Jan–Jun)' },
  { id: 'c6', grup: 'Capex (dikeluarkan per gate)', judul: 'Sepakati capex dari laba ditahan dengan Buhuril sebelum diumumkan', pic: 'Ghiyats', due: '', sumber: 'Brief hlm 9' },
];
