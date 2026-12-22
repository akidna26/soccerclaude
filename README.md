# Bola Sore: Liga Kampung

Sepak bola jalanan 3 lawan 3 di gang kampung, melawan AI, langsung di browser. Build ini (v0.2) mencakup MVP dari GDD v1.0: satu arena **Gawang Sandal**, enam karakter, tujuh jurus.

![Laga](docs/render/laga.jpg)

Gambar di atas adalah render dari gim, bukan concept art. **Kualitas visual masih menunggu persetujuan pemilik proyek** (gate GDD §3.3).

## Menjalankan

Butuh Node.js 22.12 atau lebih baru.

```bash
npm install
```

```bash
npm run dev
```

`npm run build` menghasilkan satu berkas, `dist/index.html` (sekitar 2,3 MB), yang bisa dibuka langsung tanpa server.

## Kontrol

Mengikuti pola gim bola mobile: empat tombol yang berubah sesuai situasi. Jurus tidak punya tombol khusus. **Tahan tombol yang sama sampai cincin emas, lalu lepas.**

| Tombol | Menyerang | Bertahan | Keyboard | Gamepad |
|---|---|---|---|---|
| Tembak | Ketuk/tahan. Geser atas: cungkil, bawah: melengkung, samping: tipuan | Rebut. Jadi **Tangkis** saat gawang terancam | K, Spasi | B |
| Oper | Umpan ke arah stik. Geser atas: lambung | Ganti pemain | J, Q | A, LB |
| Terobos | Umpan ke ruang kosong | Sliding | E, C | Y, X |
| Lari | Tahan: ngebut. Geser: gocek | Tahan: ngebut | Shift, H | RT, stik kanan |

| Jurus | Pemilik | Cara |
|---|---|---|
| Tendangan Halilintar | Bima | Tahan Tembak sampai emas |
| Tendangan Pisang | Rara, Adit | Tahan Tembak sampai emas |
| Roket Gang | Ucup | Tahan Tembak sampai emas |
| Umpan Siluman | Adit | Tahan Terobos sampai emas |
| Bayangan Gang | Ucup | Geser Lari ke atas |
| Tangan Beton | Jabrik (kiper) | Tangkis saat tembakan mengancam |
| Benteng Gang | Danu (kiper) | Tangkis saat tembakan mengancam |

Medali **Jurus** (layar sentuh), `L`, atau LT memilih jurus yang cocok secara otomatis. Tambahan keyboard: WASD/panah bergerak, `I` lambung/cungkil, `O` melengkung, `P`/Esc jeda.

## Aturan

- Gol sah bila bola melewati garis di antara dua sandal, di bawah tinggi virtual 2 meter.
- Tidak ada out samping; bola memantul dari pagar. Lewat garis belakang: bola milik kiper.
- Durasi 2, 3, atau 5 menit. Seri dilanjutkan Gol Emas paling lama 60 detik.
- Jurus memakai tenaga tim, yang terisi dari permainan. Tenaga kurang: tembakan biasa.

## Status

**Sudah ada:** seluruh daftar wajib GDD §12.1, ditambah lima jurus di luar minimum, tiga tingkat kesulitan, layar sentuh, dan opsi mengurangi efek sinematik.

**Belum ada (direncanakan):** online, arena Bambu dan Inpres, progresi, skill tree, kostum, turnamen, event lingkungan yang memengaruhi permainan. Ayam, layangan, warga, dan sandal terpental saat ini hanya hiasan.

## Batasan yang diketahui

- **FPS di HP sungguhan belum diukur.** Pengujian hanya memakai perender perangkat lunak.
- **Gamepad belum diuji dengan perangkat fisik.**
- Belum ada playtest manusia. Tingkat kesulitan dan serunya laga masih dugaan.
- Suara karakter memakai text-to-speech bawaan perangkat, dan diam bila tidak ada suara bahasa Indonesia. Musik dan efek adalah sintesis sementara.
- Karakter dibuat dari kode. Bentuknya lebih sederhana daripada gambar acuan, terutama tangan, lipatan kain, dan rambut.
- Latar arena adalah lukisan yang diproyeksikan ke geometri. Dari kamera jurus yang rendah, sisi gang memakai cermin dari lukisan yang sama.
- Mode potret bisa dimainkan, tetapi pandangannya sempit. Lanskap disarankan.

## Pengujian

| Perintah | Isi | Hasil 22 Des 2026 |
|---|---|---|
| `npm test` | 13 uji simulasi: gol, sandal, restart, jurus, snapshot, 60 laga penuh | 13 lulus |
| `npm run build && npm run test:e2e` | Keyboard dan multi-sentuh di Chromium: gerak, oper, tembak, jurus, jeda, hasil, main lagi | Semua lulus |
| `tools/probe.sh` | 50 laga AI lawan AI untuk tiap susunan tim | Lihat di bawah |

`test:e2e` memerlukan Playwright dengan Chromium, yang tidak termasuk dependensi proyek.

Keseimbangan (menang kiri – kanan, sisanya seri): tim kembar 25–25 dan 20–27, tim bawaan 28–22 lalu 18–32 saat sisi ditukar, susunan lain 23–27, 24–23, dan 19–30. Dengan 50 laga per susunan, selisih kecil belum berarti. Rata-rata 5–10 gol per laga.

## Dokumen

- [Arsitektur dan rencana multiplayer](docs/ARSITEKTUR.md)
- [Inventaris aset dan atribusi](docs/ASET.md)
- [Keputusan, asumsi, dan milestone berikutnya](docs/KEPUTUSAN.md)
