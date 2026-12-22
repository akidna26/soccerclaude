# Bola Sore: Liga Kampung

Sepak bola jalanan 3 lawan 3 di gang kampung, melawan AI, langsung di browser. Build ini (v0.3) mencakup MVP dari GDD v1.0: satu arena **Gawang Sandal**, enam karakter, tujuh jurus.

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

Tata letak mengikuti FC Mobile: stik di kiri; **Lari & Skill** di pojok kanan bawah, **Umpan** di kirinya, **Terobosan** di atas Umpan, **Tembak** di atas Lari. Letak dan ukurannya bisa diubah lewat Jeda > Atur letak tombol.

| Letak | Menyerang | Bertahan | Keyboard | Gamepad |
|---|---|---|---|---|
| Pojok kanan bawah | **Lari & Skill**: tahan lari, geser gocek | **Lari & Tekel**: ketuk tekel, tahan menempel lawan | Shift; H gocek, Spasi tekel | RT; stik kanan |
| Atas Lari | **Tembak**: ketuk/tahan. Geser atas cungkil, bawah melengkung, samping tipuan | **Sliding**, jadi **Tangkis** saat gawang terancam | K | B |
| Kiri Lari | **Umpan**: geser atas lambung, bawah umpan lalu lari | **Ganti** pemain | J; Q | A; LB |
| Atas Umpan | **Terobosan**: geser atas lambung | **Bek ke-2**: tahan agar teman ikut menekan, geser bawah kiper maju | E; R kiper maju | Y |

Jurus tidak punya tombol khusus: tahan Tembak atau Terobosan sampai bar emas, lalu lepas.

| Jurus | Pemilik | Cara |
|---|---|---|
| Tendangan Halilintar | Bima | Tahan Tembak sampai emas |
| Tendangan Pisang | Rara, Adit | Tahan Tembak sampai emas |
| Roket Gang | Ucup | Tahan Tembak sampai emas |
| Umpan Siluman | Adit | Tahan Terobos sampai emas |
| Bayangan Gang | Ucup | Geser Lari & Skill ke atas |
| Tangan Beton | Jabrik (kiper) | Tangkis saat tembakan mengancam |
| Benteng Gang | Danu (kiper) | Tangkis saat tembakan mengancam |

`L` atau LT memilih jurus yang cocok secara otomatis. Tambahan keyboard: WASD/panah bergerak, `I` lambung/cungkil, `O` melengkung, `P`/Esc jeda.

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
- Di HP gim selalu mendatar. Bila layar terkunci tegak, tampilan diputar 90°.

## Pengujian

| Perintah | Isi | Hasil 22 Des 2026 |
|---|---|---|
| `npm test` | 17 uji simulasi: gol, sandal, restart, jurus, snapshot, 60 laga penuh | 17 lulus |
| `npm run build && npm run test:e2e` | Keyboard dan multi-sentuh di Chromium: gerak, oper, tembak, jurus, bertahan, layar terkunci tegak, atur tombol, jeda, hasil, main lagi | Semua lulus |
| `tools/probe.sh` | 50 laga AI lawan AI untuk tiap susunan tim | Lihat di bawah |

`test:e2e` memerlukan Playwright dengan Chromium, yang tidak termasuk dependensi proyek.

Keseimbangan (menang kiri – kanan, sisanya seri): tim kembar 21–29 dan 23–26, tim bawaan 29–19 lalu 18–31 saat sisi ditukar, tukar kiper 21–29, susunan lain 22–27 dan 13–36. Yang terakhir, Ucup + Rara melawan Bima + Adit, masih berat sebelah dan perlu disetel setelah playtest. Rata-rata 7–9 gol per laga.

## Dokumen

- [Arsitektur dan rencana multiplayer](docs/ARSITEKTUR.md)
- [Inventaris aset dan atribusi](docs/ASET.md)
- [Keputusan, asumsi, dan milestone berikutnya](docs/KEPUTUSAN.md)
