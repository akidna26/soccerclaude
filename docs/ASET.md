# Inventaris aset

| Aset | Asal | Status |
|---|---|---|
| `assets-src/ref-keyart.webp`, `src/assets/keyart.webp` | Gambar acuan dari pemilik proyek; dipakai di layar judul | Sementara. **Hak pakai komersial perlu dikonfirmasi pemilik** |
| `assets-src/ref-arena.webp`, `src/assets/ground.webp`, `backdrop.webp` | Lukisan arena dari pemilik proyek, diolah `tools/bake_arena.py` | Sementara. **Hak pakai komersial perlu dikonfirmasi pemilik** |
| Karakter, wajah, motif kaos, warga, ayam, sandal, layangan, rumput, bola | Dibuat dari kode di `src/view` | Original, kualitas prototipe |
| Efek jurus, ikon, HUD | Dibuat dari kode | Original |
| Musik dan efek suara | Sintesis WebAudio di `src/view/audio.ts`, tanpa sampel | Original, placeholder |
| Suara karakter | Text-to-speech perangkat pemain | Placeholder, tidak didistribusikan |
| Font Lilita One, Nunito | Fontsource | SIL Open Font License 1.1 |
| Three.js | npm | MIT |

Layar judul memakai ilustrasi, bukan render gim. Render gim ada di `docs/render/`.
