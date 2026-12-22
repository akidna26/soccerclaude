# Inventaris aset

| Aset | Asal | Status |
|---|---|---|
| Tubuh, kulit, rambut, sepatu, dan pakaian dasar pemain (`src/assets/people`) | Data MakeHuman dari paket npm `ara3d-data` 1.4.0 (Data Collection AB, Joel Palmius, Jonas Hauquier), diolah `tools/bake_people.py` | CC0 1.0. Logo pada sepatu dihapus |
| Seragam, nomor, warna tim | Dibuat `tools/bake_people.py` dan `src/view/character.ts` | Original |
| Cahaya langit `src/assets/world/sore.exr` | HDRI "sunrise" dari paket npm `@pmndrs/assets` 1.7.0 | CC0 1.0 menurut paketnya |
| Rumput, tanah, genteng, tembok, daun (`src/assets/world/*.webp`) | Dibuat dari kode, `tools/bake_world.py` | Original |
| Rumah, pagar, pohon, warung, sandal, ayam, layangan, bola | Dibuat dari kode, `src/view/world.ts` dan `stage.ts` | Original, kualitas prototipe |
| `src/assets/keyart.webp` (layar judul) | Render gim ini, `tools/keyart.cjs` | Original |
| `assets-src/ref-*.webp` | Gambar acuan dari pemilik proyek | Hanya acuan, tidak lagi dipakai di gim |
| Efek jurus, ikon, HUD | Dibuat dari kode | Original |
| Musik dan efek suara | Sintesis WebAudio di `src/view/audio.ts`, tanpa sampel | Original, placeholder |
| Suara karakter | Text-to-speech perangkat pemain | Placeholder, tidak didistribusikan |
| Font Lilita One, Nunito | Fontsource | SIL Open Font License 1.1 |
| Three.js | npm | MIT |

Layar judul dan semua gambar di `docs/render/` adalah render gim.
