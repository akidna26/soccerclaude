# Keputusan dan asumsi

Mengacu pada GDD v1.0. Yang bertanda *asumsi* bisa diubah.

| Bagian GDD | Keputusan | Alasan | Status |
|---|---|---|---|
| §11.2 | Jurus tidak lagi hanya lewat tombol L. Jurus adalah versi "tahan sampai emas" dari tombol yang sama; L tetap ada sebagai jalan pintas | Permintaan pemilik: pemetaan standar gim bola mobile | Diputuskan |
| §11.2 | Lima tombol, satu fungsi per tombol: Tembak/Rebut, Umpan/Ganti, Terobosan/Tekel, Gocek/Blok, Lari | Pemilik merasa pemetaan v0.3 membingungkan | Diputuskan |
| §11.2 | Tangkis, Halau, dan Blok berbagi satu tombol yang namanya berubah | Ketiganya berarti "hentikan bola", dan tidak pernah dibutuhkan bersamaan | Asumsi |
| §3.3 | Tetap Three.js, tidak pindah ke Unreal Engine | UE5 tidak punya ekspor web resmi, dan lingkungan kerja ini tanpa GPU. Unreal berarti aplikasi terpasang | Menunggu keputusan pemilik |
| §3.3 | Gaya lebih realistis: manusia bertekstur, cahaya HDRI, kampung 3D | Permintaan pemilik di v0.4, menggantikan gaya lukisan | Menunggu validasi visual |
| §13.2 | Danu menjadi kiper kedua | Enam karakter untuk 3 lawan 3 butuh dua kiper; statistik bertahannya tertinggi | Asumsi |
| §13.2 | Nilai menyelamatkan dipisah dari nilai bertahan | Membedakan kiper dari bek | Asumsi |
| §8.1 | Cara kerja Umpan Siluman dan Benteng Gang | GDD belum merinci | Usulan |
| §21.2 | Lapangan 44 × 24 m (v0.3: 32 × 17,4 m), gawang 3,6 × 2 m, tanpa out samping | Pemilik: gol terlalu cepat | Asumsi |
| §21.2 | Durasi 2/3/5 menit, seri lanjut Gol Emas 60 detik | Sesi singkat di HP | Asumsi |
| §10 | Event lingkungan hanya hiasan | Di luar cakupan MVP dan menjaga laga adil | Diputuskan |

# Milestone berikutnya

1. **Validasi visual** oleh pemilik proyek. Konten baru menunggu ini.
2. **Uji di HP sungguhan:** FPS, ukuran tombol, dan seberapa mudah cincin emas dipahami. Sasaran awal: 30 FPS di HP kelas menengah.
3. **Playtest 5–8 orang**, laga lima menit. Pertanyaan utama: apakah mereka mau main lagi?
4. Sesuaikan jumlah gol, kesulitan, dan harga tenaga jurus dari hasilnya.
5. Ganti placeholder yang paling mengganggu, kemungkinan besar suara dan model karakter.
6. Baru sesudahnya: dua pemain satu perangkat, lalu Gawang Bambu.

# Perubahan

| Versi | Tanggal | Isi |
|---|---|---|
| 0.4 | 2026-12-22 | Umpan balik pemilik: lima tombol satu fungsi, lapangan lebih luas, gol lebih jarang, pemain dan kampung realistis |
| 0.3 | 2026-12-22 | Umpan balik pemilik: tombol disusun ulang mengikuti FC Mobile, selalu mendatar di HP, animasi berpegas dengan kecondongan dan gerak lanjutan, momentum lari, beban grafis HP turun |
| 0.2 | 2026-12-22 | Build 3D pertama: MVP Gawang Sandal, kontrol gaya mobile, tujuh jurus |
