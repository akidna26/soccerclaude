# Bola Sore: Liga Kampung

Sepak bola jalanan 3 lawan 3 di gang kampung, melawan AI, langsung di browser. Build ini (v0.5) mencakup MVP dari GDD v1.0: satu arena **Gawang Sandal**, enam karakter, tujuh jurus.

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

`npm run build` menghasilkan satu berkas, `dist/index.html` (sekitar 5 MB), yang bisa dibuka langsung tanpa server.

## Kontrol

Lima tombol, satu tombol satu fungsi. Warnanya tetap, namanya mengikuti situasi. Letak dan ukurannya bisa diubah lewat Jeda > Atur letak tombol.

| Tombol | Menyerang | Bertahan | Keyboard | Gamepad |
|---|---|---|---|---|
| Merah | **Tembak**: ketuk, atau tahan untuk tenaga | **Rebut**: tahan untuk mengejar lawan dan merebut bola sambil berdiri | K | B |
| Hijau | **Umpan** ke teman searah stik | **Ganti** pemain | J | A |
| Biru / oranye | **Terobosan** ke ruang kosong | **Tekel** meluncur, jauh tapi berisiko | E | Y |
| Ungu / toska | **Gocek** ke arah stik | **Blok**: pasang badan di jalur bola. Menjadi **Halau** di dekat bola liar dan **Tangkis** saat gawang terancam | Spasi | stik kanan / RB |
| Abu-abu | **Lari** | **Lari** | Shift | RT |

Tambahan, tidak wajib: geser Tembak ke atas (cungkil), bawah (melengkung), samping (tipuan); geser Umpan ke atas (lambung) atau bawah (umpan lalu lari). Keyboard: Q ganti, R kiper maju, F teman ikut menekan.

Sesaat setelah bola berhasil direbut, Tembak, Terobosan, dan Gocek diabaikan sekitar 0,2 detik supaya ketukan Rebut yang terlambat tidak menjadi tembakan.

Jurus tidak punya tombol khusus: tahan Tembak atau Terobosan sampai bar emas, lalu lepas.

| Jurus | Pemilik | Cara |
|---|---|---|
| Tendangan Halilintar | Ahmad | Tahan Tembak sampai emas |
| Tendangan Pisang | Rara, Adit | Tahan Tembak sampai emas |
| Roket Gang | Ucup | Tahan Tembak sampai emas |
| Umpan Siluman | Adit | Tahan Terobos sampai emas |
| Bayangan Gang | Ucup | Tahan Gocek |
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
- Beban grafis: sekitar 160 ribu segitiga per gambar pada kualitas penuh, termasuk bayangan. Resolusi turun otomatis bila gerak tersendat, tetapi HP lama mungkin tetap berat.
- Latar kampung adalah lukisan yang ditempel pada bentuk 3D sederhana, jadi bisa terlihat datar dari sudut kamera rendah.
- Ahmad memakai 20 pose dari pemilik gim (`assets-src/ahmad-v2`, dipasang oleh `tools/bake_ahmad.py`, yang juga menyamakan tinggi, garis tinta, dan cahaya sorenya dengan pemain lain), termasuk lari dari belakang. Lari, jalan, tendang, rebut, blok, dan oleng digerakkan rangka 15 tulang dari satu gambar (`tools/rangka_ahmad.py`, `src/view/rangka.ts`); adegan jurus, sliding, selebrasi, dan tampak belakang memakai gambar utuh. Jatuh masih meminjam gambar sliding.
- Lima pemain lain masih memakai gambar lama yang hanya tampak samping, dan gayanya berbeda dari Ahmad.
- Di HP gim selalu mendatar. Bila layar terkunci tegak, tampilan diputar 90°.

## Pengujian

| Perintah | Isi | Hasil 22 Des 2026 |
|---|---|---|
| `npm test` | 21 uji simulasi: gol, sandal, restart, jurus, rebut, blok, halau, tangkis, snapshot, 60 laga penuh | 21 lulus |
| `npm run build && npm run test:e2e` | Keyboard dan multi-sentuh di Chromium: gerak, oper, tembak, jurus, bertahan, layar terkunci tegak, atur tombol, jeda, hasil, main lagi | Semua lulus |
| `tools/probe.sh` | 50 laga AI lawan AI untuk tiap susunan tim | Lihat di bawah |

`test:e2e` memerlukan Playwright dengan Chromium, yang tidak termasuk dependensi proyek.

Keseimbangan (menang kiri – kanan dari 50 laga, sisanya seri): tim kembar 22–26 dan 22–25, tim bawaan 21–26 lalu 28–20 saat sisi ditukar, tukar kiper 17–32, susunan lain 24–25 dan 12–36. Yang terakhir masih berat sebelah dan perlu disetel setelah playtest. Rata-rata 4,3–5,1 gol per laga 3 menit, turun dari 7–9 di v0.3.

## Dokumen

- [Arsitektur dan rencana multiplayer](docs/ARSITEKTUR.md)
- [Inventaris aset dan atribusi](docs/ASET.md)
- [Keputusan, asumsi, dan milestone berikutnya](docs/KEPUTUSAN.md)
