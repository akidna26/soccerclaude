# Percobaan Ahmad di Rive

Berkas Rive ini tidak dipakai gim; gim memakai rangka yang sama lewat `src/view/rangka.ts`. `ahmad/scene.rml` berisi 15 tulang, jala gambar, tiga gerak (diam, lari, tendang), dan mesin keadaan
yang dikendalikan satu angka `gerak` (0, 1, 2). Semua gerak memakai satu gambar: `assets-src/ahmad-v2/15-lari-9.webp`.

- `python3 tools/rangka_ahmad.py` (dari akar repo) memotong gambar dan mengisi ulang bagian di antara penanda `isi:` pada `scene.rml`.
  Jangan dijalankan lagi setelah berkas disunting di Rive Editor, karena suntingan di bagian itu akan tertimpa.
- `rive ahmad --verify` memeriksa, `rive ahmad --screenshot=x.png --data=gerak=1 --advance=20` mengambil gambar.
- `rive ahmad --publish` membuat `.riv` untuk gim dan perlu `rive login`.
