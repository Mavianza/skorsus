# SkorSUS

Aplikasi web offline untuk mahasiswa yang sudah mengumpulkan jawaban **System Usability Scale (SUS)** dan ingin memeriksa skor per responden sebelum memasukkannya ke laporan evaluasi. Data contoh dalam aplikasi bersifat fiktif.

## Langsung coba

1. Ekstrak arsip proyek dan buka `SkorSUS.html` di Chrome atau Edge. Vue sudah dibundel sehingga halaman dapat dibuka tanpa instalasi, server, atau internet.
2. Klik **Muat contoh fiktif**, lalu pilih `R-01` untuk menelusuri kontribusi Q1 sampai Q10. Pilih `R-04` atau filter **Belum lengkap** untuk menemukan jawaban yang masih kosong.
3. Isi jawaban yang hilang lewat **Ubah respons**. Untuk data sendiri, gunakan **Tambah respons** atau **Unduh templat**, lalu lengkapi CSV dan pilih **Impor CSV**.
4. Klik **Unduh rekap CSV** untuk mendapatkan skor dan status per ID. Klik **Unduh data CSV** untuk membuat cadangan yang bisa diimpor lagi.

![SkorSUS menampilkan empat respons fiktif dan jejak skor R-01](docs/hasil.jpg)

## Fitur

- Impor CSV dengan pemisah koma atau titik koma, validasi per baris, dan konfirmasi sebelum mengganti data yang ada.
- Tambah, ubah, dan hapus respons, lalu filter berdasarkan kelengkapan. Data tersimpan di browser pada perangkat yang dipakai.
- Lihat jejak tiap butir, skor per responden, rata-rata, dan median. Respons yang belum lengkap tetap terlihat bersama daftar butir yang kosong.
- Unduh templat, data mentah untuk cadangan, atau rekap dengan kolom `status`, `skor_sus`, dan `butir_kosong`.

## Format CSV dan contoh hasil

Gunakan CSV UTF-8. Header memuat `id` dan `q1` sampai `q10` tepat sekali. Urutan kolom boleh berbeda. Setiap jawaban berisi angka bulat 1–5 atau sel kosong. ID terdiri dari 1–24 karakter, diawali huruf atau angka, lalu boleh memuat `_` dan `-`. Huruf besar dan kecil diperlakukan sama saat memeriksa ID rangkap. Batasnya 200 respons dan 64 KiB per berkas.

```csv
id,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10
R-01,5,2,5,2,5,2,4,2,4,1
R-04,4,,4,2,5,2,,1,4,2
```

`R-01` mendapat 85. `R-04` memiliki dua butir kosong (Q2 dan Q7) sehingga kolom skornya kosong. Data contoh bawaan punya tiga respons lengkap dengan skor 85, 70, dan 50, serta satu respons belum lengkap. Aplikasi menampilkan rata-rata **68,33** dan median **70,00**.

## Perhitungan dan jaminan

Untuk kuesioner SUS standar dengan urutan pernyataan asli, kontribusi butir ganjil adalah jawaban dikurangi 1. Kontribusi butir genap adalah 5 dikurangi jawaban. Jumlah 10 kontribusi dikalikan 2,5 untuk menghasilkan skor pada skala 0–100. [Brooke, *SUS: A Quick and Dirty Usability Scale* (1996)](https://hci-studies.org/methods-and-measures/downloads/SUS_Brooke1996.pdf) · [DOT&E, *Repository of Validated Scales*, bagian SUS](https://www.dote.osd.mil/Portals/97/pub/memos/Repository%20of%20Validated%20Scales%20for%20Human%20Factors%20Evaluation_WithCover.pdf?ver=2020-07-02-113412-667#page=6)

Aplikasi memasukkan setiap respons lengkap dalam rata-rata dan median, termasuk skor sah **0**. Respons dengan sel kosong diberi status **Belum lengkap**. Mesin skor menyimpan kontribusi sebagai bilangan bulat dan membulatkan rata-rata ke dua desimal dari jumlah kontribusi dan jumlah respons lengkap.

**Impor yang ditolak mempertahankan seluruh data yang sedang dibuka dan rekapnya.** Aplikasi membaca dan memvalidasi semua baris sebelum meminta konfirmasi penggantian. Tes browser membandingkan ekspor sebelum dan sesudah impor yang gagal, lalu memastikan impor valid berikutnya dapat disimpan dan dibuka ulang.

Gunakan satu tab per berkas. Penyimpanan browser untuk `file:` dapat berbeda menurut browser, profil, dan lokasi berkas. Gunakan **Unduh data CSV** untuk memindahkan hasil atau memulihkan jawaban saat penyimpanan browser tidak tersedia. Skor dilaporkan pada skala SUS. Penafsiran skor dan pemilihan responden tetap bagian dari evaluasi yang kamu lakukan.

## Bangun ulang dan uji

Gunakan Node.js 20 atau lebih baru dan Python 3.10 atau lebih baru. Instalasi dependensi di bawah diperlukan untuk pengembangan dan pengujian.

```sh
npm ci
python -B build.py
python -B build.py --check
node --test tests/core.test.cjs

python -m pip install -r requirements-test.txt
python -m playwright install chromium
python -B tests/browser.py
```

| Bagian | Tanggung jawab |
| --- | --- |
| `src/csv.js` | Membaca CSV, memeriksa struktur, dan menyimpan nomor baris untuk pesan kesalahan |
| `src/core.js` | Memvalidasi respons, menghitung jejak dan statistik, serta menulis CSV |
| `src/app.js`, `src/page.html`, `src/style.css` | Form, filter, status, tampilan, dan penyimpanan lokal |
| `build.py` | Membundel Vue, sumber, dan gaya ke `SkorSUS.html` |
| `tests/` | Pengujian mesin skor, format CSV, dan alur di browser |

Pada 8 Desember 2026, enam tes Node.js dan tiga tes integrasi Chromium di Linux lulus. Pengujian browser mencakup pemuatan HTML dengan jaringan mati, unduhan rekap, penolakan impor tanpa kehilangan data, penyimpanan setelah halaman dimuat ulang, serta formulir pada lebar 390 dan 320 piksel. Pemeriksaan sumber JavaScript dan konsistensi berkas HTML juga lulus.

Tangkapan layar pengujian tersedia untuk [keadaan awal](docs/awal.jpg), [hasil](docs/hasil.jpg), [impor gagal](docs/gagal.jpg), dan [tampilan ponsel](docs/ponsel.jpg).
