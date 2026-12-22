# Arsitektur

TypeScript, Three.js, dan Vite. Aturan utamanya satu: **simulasi tidak tahu apa pun tentang layar, suara, atau perangkat masukan.**

```
perangkat / AI / (nanti) jaringan
        │ Command
        ▼
  src/sim  ── step(state, commands) tiap 1/60 detik ──► event[]
        │ state (hanya dibaca)                            │
        ▼                                                 ▼
  src/view, src/ui : gambar, kamera, animasi, suara, HUD
```

| Modul | Tanggung jawab |
|---|---|
| `src/sim/types.ts`, `data.ts` | Bentuk state dan command; ukuran lapangan, statistik karakter, angka jurus |
| `src/sim/match.ts` | Aturan laga: fase, penguasaan bola, aksi, jurus, tenaga, skor, waktu |
| `src/sim/ball.ts` | Gerak bola, pantulan, lengkung, bidang gawang virtual |
| `src/sim/ai.ts` | AI menghasilkan `Command` yang sama dengan manusia |
| `src/input/input.ts` | Keyboard, sentuh, dan gamepad menjadi `Command` |
| `src/view/` | Dunia, karakter, pose, efek, kamera, suara |
| `src/ui/` | Menu dan HUD |
| `src/main.ts` | Penghubung: loop waktu tetap, jeda, layar |

## Simulasi

- Tick tetap 60 Hz. Gerak lambat jurus hanya memperlambat laju tick, bukan rumusnya.
- Semua keacakan berasal dari seed di dalam state. Snapshot yang diputar ulang memberi hasil identik, dan ini diuji.
- State berupa data biasa sehingga bisa disalin dan dikirim.
- Kamera, efek, dan sandal terpental tidak bisa mengubah skor atau bola.

## Rendering

- Arena: lukisan acuan diproyeksikan menjadi tekstur tanah dan latar (`tools/bake_arena.py`, `src/view/paintcam.ts`), ditambah rumput, pohon, sandal, dan warga 3D (`src/view/world.ts`). Pemain adalah papan gambar 2D (`sprite.ts`) dari atlas `tools/bake_sprite.py`; bingkai dipilih di `stage.ts` dari keadaan simulasi, dan bayangannya dijatuhkan papan kedua yang menghadap matahari. Badan dan baju warga dibuat `tools/bake_anak.py` dan dibaca dari `anak.bin` (`people.ts`); kepala, rambut, dan wajah dibuat saat gim dimuat (`kepala.ts`, `faces.ts`). Semuanya memakai satu kerangka 15 tulang dan cel shading (`toon.ts`).
- Animasi pemain (`boneka.ts`): tubuh, lengan, dan kaki dipotong dari satu gambar, dibengkokkan halus di sendi, digerakkan kurva berulang, dan tapak terendah selalu menempel tanah. Pose jurus, tekel luncur, jatuh, terbang, dan peluk bola tetap gambar utuh. Warga memakai pose prosedural 3D.

# Rencana multiplayer

Belum ada kode jaringan. Usulan urutannya:

1. **Dua pemain, satu perangkat.** `ctrl` sudah menyimpan pemain aktif per tim. Membuktikan dua sumber command.
2. **Server otoritatif.** `src/sim` dijalankan di Node; klien hanya mengirim command. Server memeriksa tenaga, jarak, dan cooldown lewat `step` yang sama.
3. **Prediksi dan rekonsiliasi.** Klien memprediksi pemain sendiri, lalu memutar ulang command dari snapshot server.
4. **Ruang privat dengan kode undangan**, sambung ulang, dan AI pengganti pemain yang putus.
5. Matchmaking, lalu ranked, setelah tahap 4 stabil.

| Risiko | Penanganan |
|---|---|
| Fungsi `Math` bisa berbeda tipis antar mesin JavaScript | Server menjadi acuan dan mengirim snapshot; jangan mengandalkan lockstep |
| Gerak lambat jurus mengubah laju waktu | Online: laju tetap, sinematik jadi sisipan singkat tanpa memperlambat |
| Perebutan bola saat latensi tinggi | Server memutuskan; uji dengan jeda 50, 100, dan 200 ms serta paket hilang 1–5% |

Uji yang perlu ditambah: input serentak, paket terlambat atau hilang, sambung ulang, dan penolakan command tidak sah.
