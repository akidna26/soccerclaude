# Keputusan dan asumsi

Mengacu pada GDD v1.0. Yang bertanda *asumsi* bisa diubah.

| Bagian GDD | Keputusan | Alasan | Status |
|---|---|---|---|
| §11.2 | Jurus tidak lagi hanya lewat tombol L. Jurus adalah versi "tahan sampai emas" dari tombol yang sama; L tetap ada sebagai jalan pintas | Permintaan pemilik: pemetaan standar gim bola mobile | Diputuskan |
| §11.2 | Lari & Skill di pojok, Umpan di kirinya, Terobosan di atas Umpan, Tembak di atas Lari. Tekel ada di tombol Lari | Tata letak FC Mobile menurut sumber komunitas | Diputuskan |
| §11.2 | Saat bertahan: Ganti di letak Umpan, Sliding di letak Tembak, Bek ke-2 di letak Terobosan | Nama dan fungsi mengikuti tabel kontrol FC Mobile di FIFPlay (versi 2023-2024), letak persisnya belum | Asumsi |
| §3.3 | Three.js, 3D penuh. Lukisan acuan diproyeksikan ke dunia | Mendekati gaya acuan sambil tetap jalan di browser | Menunggu validasi visual |
| §13.2 | Danu menjadi kiper kedua | Enam karakter untuk 3 lawan 3 butuh dua kiper; statistik bertahannya tertinggi | Asumsi |
| §13.2 | Nilai menyelamatkan dipisah dari nilai bertahan | Membedakan kiper dari bek | Asumsi |
| §8.1 | Cara kerja Umpan Siluman dan Benteng Gang | GDD belum merinci | Usulan |
| §21.2 | Lapangan 32 × 17,4 m, gawang 3,6 × 2 m, tanpa out samping | Tempo cepat, sedikit jeda | Asumsi |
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
| 0.3 | 2026-12-22 | Umpan balik pemilik: tombol disusun ulang mengikuti FC Mobile, selalu mendatar di HP, animasi berpegas dengan kecondongan dan gerak lanjutan, momentum lari, beban grafis HP turun |
| 0.2 | 2026-12-22 | Build 3D pertama: MVP Gawang Sandal, kontrol gaya mobile, tujuh jurus |
