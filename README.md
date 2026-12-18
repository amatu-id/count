# Count

Hitung benda lewat kamera, langsung saat diarahkan, lalu foto dan jadikan laporan. Bisa juga mengukur panjang, lebar, dan luas.

Situs: https://amatu-id.github.io/count/

- **Otomatis**: 365 jenis benda sehari-hari (botol, kaleng, gelas, kursi, kendaraan, dan lain-lain) dan uang kertas.
- **Uang**: lembar per nominal dan jumlah totalnya. Rupiah kertas emisi 2016 dan 2022, Rp75.000 tahun 2020, dan koin Rp100, 200, 500, 1.000. Nominal koin ditebak dari ukurannya dan bisa diganti.
- **Butiran**: batu, biji, beras, baut. Tepat bila tersebar di alas polos; tumpukan diberi tanda perkiraan.
- **Ubin**: ubin, bata, dan bidang lain yang dipisah garis. Ubin yang terpotong tepi foto dihitung terpisah.
- **Contoh**: tandai satu benda, yang serupa ikut dihitung.
- **Ukur**: dari foto dengan benda acuan (KTP, A4, uang, ubin), dengan sensor gerak, atau AR (Chrome di Android dengan ARCore).
- **Laporan**: foto dan hasil berdampingan atau terpisah; JPG, PNG, PDF, CSV.

Semua perhitungan terjadi di perangkat. Gambar tidak dikirim ke mana pun.

## Batas

- Uang yang tertumpuk penuh tidak terlihat kamera, jadi tidak terhitung. Uang yang terpotong separuh di tepi foto bisa salah nominal.
- Hasil foto dengan acuan berlaku untuk benda di bidang yang sama dengan acuannya.
- Browser di iPhone tidak memberi situs web akses ke LiDAR atau ARKit. Di iPhone pakai Foto + acuan atau Sensor gerak.

## Berkas

- `index.html`, `app.css`, `app.js`: halaman, kamera, editor, riwayat.
- `core.js`: pengelompokan, penjumlahan, matematika ukuran. `report.js`: tanda di foto dan semua berkas unduhan. `ar.js`: ukur dengan AR.
- `cv.worker.js`: uang, koin, butiran, ubin, benda serupa, pencari acuan (OpenCV.js).
- `det.worker.js`, `models/`: pengenal benda (ONNX Runtime Web). Versi 11 MB dipakai dulu, versi 42 MB menyusul bila perangkat punya WebGPU.
- `data/rupiah.bin`: ciri tiap sisi uang, dibuat oleh `tools/build-rupiah.mjs`. `tools/ham.wat`: sumber WebAssembly pencocok ciri.

Tanpa proses build. Naikkan semua `?v=` di `index.html`, `app.js`, dan `cv.worker.js` setiap mengubah js, css, atau data.

Data: IndexedDB `amatu-count` (laporan dan fotonya) dan `count.prefs` di localStorage, disinkronkan per akun oleh `/amatu.js`. Kamera pilihan (`pt.count.cam`) tetap di perangkat.

## Sumber

- [D-FINE](https://github.com/Peterande/D-FINE) small, Objects365, Apache-2.0, dari [onnx-community/dfine_s_obj365-ONNX](https://huggingface.co/onnx-community/dfine_s_obj365-ONNX).
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT. [OpenCV.js](https://github.com/TechStark/opencv-js) 4.12.0, Apache-2.0.
- Ciri uang emisi 2022 dan Rp75.000: pindaian domain publik di Wikimedia Commons. Emisi 2016: foto oleh [Runge66](https://commons.wikimedia.org/wiki/File:2016_100000_a.jpg) di Wikimedia Commons, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), diubah menjadi titik ciri dan gambar abu-abu 64 × 28 piksel; bagian data itu berlisensi sama.
