# Inventaris aset

| Aset | Asal | Status |
|---|---|---|
| Bentuk tubuh dan baju dasar anak-anak (`src/assets/people/anak.bin`, `*_kain.webp`) | Data MakeHuman dari paket npm `ara3d-data` 1.4.0 (Data Collection AB, Joel Palmius, Jonas Hauquier), diubah menjadi remaja berbaju kedodoran oleh `tools/bake_anak.py` | CC0 1.0 |
| Kepala, rambut, wajah, motif kaus, sandal, topi, peci, kerudung | Dibuat dari kode: `src/view/kepala.ts`, `faces.ts`, `toon.ts` | Original |
| Tanah lapangan dan latar kampung (`src/assets/ground.webp`, `backdrop.webp`) | Gambar acuan arena dari pemilik proyek, diproyeksikan ke lapangan 3D oleh `tools/bake_arena.py`; garis kapur digambar ulang sesuai ukuran simulasi | Milik pemilik proyek. Asal-usul dan hak pakai gambarnya perlu dipastikan sebelum rilis |
| Pohon, gunung, rumput, sandal gawang, ayam, layangan, bola | Dibuat dari kode, `src/view/world.ts` dan `stage.ts` | Original |
| `src/assets/keyart.webp` (layar judul) | Render gim ini, `tools/keyart.cjs` | Original |
| `assets-src/ref-*.webp` | Gambar acuan dari pemilik proyek | `ref-arena` menjadi bahan tanah dan latar; `ref-keyart` hanya acuan |
| Efek jurus, ikon, HUD | Dibuat dari kode | Original |
| Musik dan efek suara | Sintesis WebAudio di `src/view/audio.ts`, tanpa sampel | Original, placeholder |
| Suara karakter | Text-to-speech perangkat pemain | Placeholder, tidak didistribusikan |
| Font Lilita One, Nunito | Fontsource | SIL Open Font License 1.1 |
| Three.js | npm | MIT |

Layar judul dan semua gambar di `docs/render/` adalah render gim.
