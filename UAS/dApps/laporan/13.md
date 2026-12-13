# Laporan Audit Keamanan Dasar dApp Hipelem

**Mata Kuliah:** Teknologi & Rekayasa Blockchain (Berbasis Proyek) — Praktikum 13
**Kelompok / Anggota:** [ISI NAMA KELOMPOK DAN ANGGOTA]
**Objek audit:** `contracts/Hipelem.sol` (Solidity ^0.8.20), `app.js`, `index.html`, `scripts/`
**Jaringan:** Hardhat Local (Chain ID 31337)
**Alat:** Hardhat 3 + Mocha/Chai (`npx hardhat test test/Audit13.test.ts`), pencarian manual (`grep`), MetaMask

> Catatan: `Hipelem.sol` **tidak memiliki `onlyOwner`, owner global, maupun constructor**. Pengaman aksesnya adalah modifier `hanyaPembuat(_id)` (baris 83–89), yaitu pemilik per film: akun yang memanggil `tambahFilm` menjadi `pembuat` film itu, dan hanya `pembuat` yang boleh mengubahnya. Deployer **bukan** otomatis pemilik film.

---

## 1. Inventaris Fungsi Tulis

Ada **6 fungsi tulis** (fungsi yang mengubah state):

| Fungsi | Baris | Boleh dipanggil | Pengaman | Hasil uji |
|---|---|---|---|---|
| `tambahFilm` | 140 | siapa saja (pendaftar jadi `pembuat`) | tanpa pembatasan akses (desain pendaftaran terbuka); input divalidasi `_validasiInput` (baris 127–137) | judul/sutradara/sinopsis kosong dan durasi 0 revert; tidak ada batas panjang teks → **F3** |
| `perbaruiSinopsisFilm` | 178 | `pembuat` film itu | `hanyaPembuat` + sinopsis tidak kosong | revert untuk bukan-pemilik |
| `perbaruiFilm` | 185 | `pembuat` film itu | `hanyaPembuat` + `_validasiInput` | revert untuk bukan-pemilik |
| `transferKepemilikanFilm` | 206 | `pembuat` film itu | `hanyaPembuat` + penerima ≠ `address(0)` + penerima ≠ pengirim | revert untuk bukan-pemilik; satu langkah tanpa konfirmasi penerima → **F2** |
| `ubahStatusFilm` | 221 | `pembuat` film itu | `hanyaPembuat` + status baru ≠ status sekarang + **urutan (setelah perbaikan F1)** | revert untuk bukan-pemilik; sebelum perbaikan urutan bebas → **F1** |
| `hapusFilm` | 231 | `pembuat` film itu | `hanyaPembuat` | revert untuk bukan-pemilik |

String revert asli di `.sol` yang dipakai test: baris 84 `"Error: ID film tidak ditemukan."`, baris 86 `"Error: Film tidak ditemukan atau sudah dihapus."`, baris 87 `"Error: Akses ditolak! Hanya pembuat film yang dapat mengubah data."`, baris 223 `"Error: Status film sudah sama."`, baris 225 `"Error: Status harus berurutan."`.

---

## 2. Uji Akses: Bukan-Pihak Harus Revert

Setup test: akun `pemilik` mendaftarkan film #1 lewat `tambahFilm`; akun `bukanPemilik` adalah akun lain. File: `test/Audit13.test.ts`.

Hasil `npx hardhat test test/Audit13.test.ts` (akhir pekerjaan, setelah perbaikan F1):

```text
  Audit 13 - Hipelem
    Uji akses: bukan-pemilik DITOLAK
      ✔ ubahStatusFilm
      ✔ perbaruiFilm
      ✔ perbaruiSinopsisFilm
      ✔ transferKepemilikanFilm
      ✔ hapusFilm
      ✔ ID yang tidak ada ditolak (ID 99)
      ✔ film yang sudah dihapus tidak bisa diubah lagi
    Pemilik BOLEH
      ✔ status awal film baru = Belum Tayang
      ✔ ubahStatusFilm Belum Tayang -> Segera Tayang
      ✔ transferKepemilikanFilm: pemilik baru mengambil alih, pemilik lama kehilangan akses
    tambahFilm terbuka untuk siapa saja, TAPI input divalidasi
      ✔ judul kosong ditolak
      ✔ sutradara kosong ditolak
      ✔ durasi 0 ditolak
      ✔ sinopsis kosong ditolak
      ✔ genre di luar enum (8) ditolak oleh ABI decoder
    F1 - urutan status (setelah perbaikan)
      ✔ Belum Tayang -> Sedang Tayang (melompat) DITOLAK
      ✔ urutan penuh Belum -> Segera -> Sedang diterima
      ✔ Sedang Tayang adalah status akhir: mundur ke Belum Tayang DITOLAK
      ✔ status yang sama ditolak
    TEMUAN yang ditunda (hijau = temuan terbukti)
      ✔ F2: transfer ke alamat salah langsung final (tanpa konfirmasi penerima)
      ✔ F2: film bisa dikirim ke alamat contract sendiri -> terkunci selamanya
      ✔ F3: tidak ada batas panjang teks (judul 5000 karakter diterima)

  22 passing
```

Kelima fungsi ber-modifier `hanyaPembuat` revert dengan string yang sama persis dengan `.sol` bila dipanggil bukan-pemilik.

**Uji manual dari frontend:** [TEMPEL TANGKAPAN LAYAR — pindahkan MetaMask ke akun bukan-pemilik, kirim form Ubah Status/Update/Transfer; transaksi harus gagal dan status di dashboard tidak berubah.]

---

## 3. Reentrancy dan Pola CEI

Pencarian pemanggilan luar di `Hipelem.sol`:

```text
grep -n -E '\.transfer\(|\.call\(|\.call\{|\.send\(|delegatecall|payable|selfdestruct' contracts/Hipelem.sol
→ 0 baris
```

`grep -n -i transfer` hanya mengenai baris 205 (komentar) dan baris 206 (definisi fungsi `transferKepemilikanFilm`), yaitu **nama fungsi**, bukan pemanggilan luar. Kontrak juga tidak memiliki fungsi `payable` dan tidak menyimpan ether.

**Verdict: reentrancy TIDAK BERLAKU** untuk Hipelem (bukan "aman karena CEI benar"). Menambahkan `ReentrancyGuard` tidak memperbaiki temuan apa pun. Guard dan pola CEI baru relevan bila kelak ditambah fungsi yang memanggil pihak luar (misalnya tarik dana).

---

## 4. Audit UI dan Kebersihan Repo

| Pemeriksaan | Hasil |
|---|---|
| Alamat contract di `app.js` dan `scripts/` | `app.js` (baris 46), `scripts/tambah-film.js`, dan `scripts/perbarui-film.js` harus memakai alamat **hasil deploy terbaru**. Setiap kali node di-restart atau contract di-deploy ulang, perbarui ketiga file. `app.js` memeriksa `getCode(alamat)` sebelum membaca/menulis; bila kosong, halaman menampilkan pesan dan tidak mengirim transaksi. |
| Seed phrase / private key di repo | Pencarian pola `0x` + 64 heks, `mnemonic`, `seed phrase`, `PRIVATE_KEY`, `BEGIN … PRIVATE KEY` (tanpa `node_modules`, `artifacts`, `cache`) tidak menemukan kunci. Satu-satunya kecocokan adalah nama variabel `SEPOLIA_PRIVATE_KEY` di `hardhat.config.ts`, yang dibaca lewat `configVariable(...)` (tidak ditulis langsung), dan teks petunjuk di README. `.gitignore` sudah mengabaikan `.env` dan `.env.*`. |
| Akun MetaMask | Akun yang diimpor adalah akun bawaan Hardhat (kunci publik yang terkenal) dan hanya dipakai di jaringan lokal. Jangan pernah mengimpor akun berisi dana nyata ke jaringan lokal. |
| Injeksi HTML (XSS) | Data dari blockchain (judul, sutradara, sinopsis, genre, status) dan teks event ditampilkan lewat `escapeHtml(...)` sebelum masuk `innerHTML`. Pesan status memakai `innerText`. |
| Validasi form sebelum transaksi | `app.js` menolak sebelum pop-up MetaMask: input kosong, durasi ≤ 0, ID ≤ 0, alamat penerima tidak valid atau `0x000…`, dan (setelah perbaikan F1) perubahan status yang tidak berurutan. |
| Perilaku pop-up MetaMask | [ISI HASIL + TANGKAPAN LAYAR — kirim satu transaksi, baca pop-up: tujuan harus alamat Hipelem, data sesuai fungsi, estimasi gas wajar.] |
| Uji input tidak valid dari form | [ISI HASIL + TANGKAPAN LAYAR — kirim form kosong; harus ditolak oleh form tanpa membuka MetaMask.] |

---

## 5. Temuan

### F1 — Urutan status bisa dilompati dan dimundurkan (Sedang) — **DIPERBAIKI**

- **Bukti (sebelum perbaikan):** test berikut hijau, artinya lubangnya ada.
  - `TEMUAN: pemilik bisa melompati Belum Tayang -> Sedang Tayang` → `ubahStatusFilm(1, 2)` berhasil pada film berstatus Belum Tayang.
  - `TEMUAN: status bisa mundur Sedang Tayang -> Belum Tayang` → `ubahStatusFilm(1, 0)` berhasil.
  - Hasil run sebelum perbaikan: **20 passing** (termasuk kedua test TEMUAN di atas).
- **Rekomendasi:** status hanya boleh maju satu tahap; `Sedang Tayang` adalah status akhir.
- **Perbaikan** di `ubahStatusFilm`:

  Sebelum:
  ```solidity
  Film storage f = semuaFilm[idKeIndex[_id]];
  require(f.status != _statusBaru, "Error: Status film sudah sama.");
  f.status = _statusBaru;
  ```
  Sesudah:
  ```solidity
  Film storage f = semuaFilm[idKeIndex[_id]];
  require(f.status != _statusBaru, "Error: Status film sudah sama.");
  require(uint256(_statusBaru) == uint256(f.status) + 1, "Error: Status harus berurutan.");
  f.status = _statusBaru;
  ```
- **Hasil test ulang:** kedua test TEMUAN diganti test perbaikan (`F1 - urutan status (setelah perbaikan)`): melompat ditolak, mundur ditolak, urutan penuh diterima, status sama ditolak. Seluruh test akses tetap hijau → **22 passing**.
- **Dampak frontend:** `app.js` kini memeriksa status saat ini sebelum membuka MetaMask dan menampilkan pesan yang jelas bila pilihan tidak berurutan.
- **Status:** Diperbaiki.

### F2 — Transfer kepemilikan satu langkah, tanpa konfirmasi penerima (Sedang) — **DITUNDA**

- **Bukti:** dua test TEMUAN hijau.
  - Transfer ke alamat acak yang tidak dimiliki siapa pun berhasil, lalu pemilik lama langsung kehilangan akses (revert "Hanya pembuat film…").
  - Transfer ke alamat **contract Hipelem sendiri** berhasil, sehingga film terkunci selamanya karena contract tidak punya fungsi untuk bertindak sebagai pemilik.
- **Risiko:** salah ketik alamat atau *address poisoning* (alamat mirip yang ditempel dari riwayat) membuat film hilang tanpa bisa dikembalikan.
- **Rekomendasi:** pola dua langkah (pemilik mengajukan, penerima menerima), atau minimal `require(_pemilikBaru != address(this))`.
- **Status:** Ditunda. Alasan: pola dua langkah menambah fungsi dan event baru sehingga mengubah ABI serta frontend, di luar ruang lingkup praktikum ini. Mitigasi sementara: frontend memvalidasi format alamat dan menolak `0x000…`; pengguna wajib membaca alamat di pop-up MetaMask sebelum Confirm.

### F3 — Tanpa batas panjang teks (Rendah) — **DITUNDA**

- **Bukti:** test `F3: tidak ada batas panjang teks (judul 5000 karakter diterima)` hijau.
- **Risiko:** siapa pun bisa mendaftarkan film berisi teks sangat panjang sehingga dashboard menjadi berat dan penuh. Biaya gas ditanggung pengirim, jadi tidak merugikan pengguna lain secara langsung.
- **Rekomendasi:** `require(bytes(_judul).length <= 100, ...)` dan batas serupa untuk sutradara dan sinopsis.
- **Status:** Ditunda. Alasan: dampaknya rendah dan butuh keputusan batas yang disepakati kelompok.

### F4 — Reentrancy: tidak berlaku (Info, bukan temuan)

- **Bukti:** pencarian `.transfer(` / `.call(` / `payable` di `.sol` = 0 baris; kontrak tidak menyimpan ether (lihat bagian 3).
- **Rekomendasi:** `ReentrancyGuard` tidak perlu selama tidak ada fungsi yang memanggil pihak luar.
- **Status:** Tidak perlu diperbaiki.

### Catatan pengamatan (dari membaca kode, tanpa test)

- `hapusFilm` bersifat *soft delete* (`ada = false`); data tetap ada di array dan `totalFilm` tidak berkurang.
- `ambilSemuaFilmDetail` (view) dan `_hapusDariList` melakukan perulangan tanpa batas. Untuk jumlah film yang sangat besar, pembacaan dapat melebihi batas gas panggilan RPC. Belum diuji, jadi belum dihitung sebagai temuan.

---

## 6. Ringkasan

| ID | Temuan | Tingkat | Status |
|---|---|---|---|
| F1 | Urutan status bisa dilompati/dimundurkan | Sedang | Diperbaiki |
| F2 | Transfer satu langkah, bisa ke alamat salah atau alamat contract | Sedang | Ditunda (ubah ABI + frontend) |
| F3 | Tanpa batas panjang teks | Rendah | Ditunda |
| F4 | Reentrancy | Info | Tidak berlaku |

**Perintah untuk mereproduksi:**

```bash
cd ptmn9/dApps
npx hardhat compile
npx hardhat test test/Audit13.test.ts
```

Setelah contract berubah: deploy ulang (`npx hardhat run scripts/deploy.js --network localhost`) dan perbarui alamat di `app.js`, `scripts/tambah-film.js`, `scripts/perbarui-film.js`.

**Batas audit:** audit dasar ini tidak menjamin contract bebas celah. Untuk aset sungguhan diperlukan auditor profesional dan bug bounty; praktikum ini memakai jaringan lokal.