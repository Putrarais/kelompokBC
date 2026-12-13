# Laporan Praktikum 14 — Penyimpanan Terdesentralisasi (IPFS) pada dApp Hipelem

**Mata Kuliah:** Teknologi & Rekayasa Blockchain (Berbasis Proyek)
**Kelompok / Anggota:** [ISI NAMA KELOMPOK DAN ANGGOTA]
**Objek:** `contracts/Hipelem.sol`, `app.js`, `index.html` (folder `ptmn9/dApps`)
**Jaringan:** Hardhat Local (Chain ID 31337) · **Penyimpanan file:** IPFS lewat Pinata

---

## 1. Tujuan

1. Memahami content addressing dan CID sebagai sidik jari file di IPFS.
2. Mengunggah dokumen ke IPFS dan memastikan file ter-pin.
3. Menambahkan fungsi penyimpan CID ke smart contract (pola hash-on-chain) dengan pengaman pemilik per film.
4. Menampilkan link IPFS di dashboard dari CID yang dibaca on-chain.
5. Memverifikasi integritas dokumen: CID di link cocok dengan CID on-chain.

## 2. Penyesuaian Modul ke Hipelem

Modul memakai contoh SupplyChainKopi, sehingga nama-namanya diganti mengikuti kontrak Hipelem:

| Modul (SupplyChainKopi) | Hipelem |
|---|---|
| batch kopi | film |
| `daftarPanenBaru` | `tambahFilm` |
| `pemilikSaatIni` | `pembuat` (pemilik film) |
| `require(msg.sender == pemilikSaatIni)` | modifier `hanyaPembuat(_id)` (baris 83–89) |
| `dokumenBatch` | `dokumenFilm` |
| `DokumenDitautkan(idkopi, cid, pelaku)` | `DokumenDitautkan(id indexed, cid, pelaku indexed)` |

> Hipelem tidak memiliki `onlyOwner`, owner global, maupun constructor. Pengaman `simpanDokumen` adalah `hanyaPembuat`, sama dengan fungsi tulis lainnya.

Dokumen pendukung yang diunggah: **[ISI, misalnya poster film / sinopsis lengkap / laporan QC dalam PDF]**.

## 3. Alur: File → CID → Contract → Dashboard → Feed

```text
 [OFF-CHAIN]                     [ON-CHAIN]                    [DASHBOARD]
 dokumen.pdf ──upload──> Pinata/IPFS
                         (status Pinned) ──> CID ──simpanDokumen(id, cid)──> dokumenFilm[id]
                                                                │ emit DokumenDitautkan
                                                                ▼
                                                  dokumenFilm(id) ──> link gateway + CID
                                                  queryFilter / kontrak.on ──> Live Feed
```

Satu-satunya yang menyeberang dari off-chain ke on-chain adalah **CID**, bukan filenya.

---

## 4. Langkah Kerja dan Hasil

### Tahap 1 — Upload dokumen ke IPFS (Pinata)

1. Buka Pinata → **Upload → File**, pilih dokumen.
2. Pilih jaringan **Public**. File yang diunggah sebagai *Private* tidak bisa dibuka lewat gateway publik seperti `ipfs.io`.
3. Tunggu sampai file muncul di daftar, lalu salin **CID**-nya (hanya CID, bukan seluruh URL).
4. Buka `https://ipfs.io/ipfs/<CID>` dan `https://gateway.pinata.cloud/ipfs/<CID>` di tab baru; dokumen harus terbuka di keduanya.

| Item | Isi |
|---|---|
| Nama file | [ISI] |
| CID | [ISI CID DARI PINATA] |
| Status | Pinned / Public |
| Gateway 1 (ipfs.io) | [TEMPEL TANGKAPAN LAYAR dokumen terbuka] |
| Gateway 2 (Pinata) | [TEMPEL TANGKAPAN LAYAR dokumen terbuka] |

> Upload saja belum cukup: file yang tidak di-pin bisa dibersihkan node (garbage collection) dan link-nya mati. CID yang disimpan on-chain untuk file yang tidak ter-pin adalah janji kosong.

### Tahap 2 — Tambah fungsi simpan CID ke contract

Penambahan ada di akhir `Hipelem.sol` (baris 305–317), ditandai `[BARU P14]`, sehingga nomor baris bagian audit Praktikum 13 tidak bergeser:

```solidity
// CID dokumen per ID film ("" = belum ada dokumen).
mapping(uint256 => string) public dokumenFilm;

// Jejak penautan CID, supaya tercatat di Live Feed.
event DokumenDitautkan(uint256 indexed id, string cid, address indexed pelaku);

function simpanDokumen(uint256 _id, string calldata _cid) public hanyaPembuat(_id) {
    require(bytes(_cid).length > 0, "Error: CID dokumen tidak boleh kosong.");
    require(bytes(_cid).length <= 100, "Error: CID dokumen terlalu panjang.");

    dokumenFilm[_id] = _cid;
    emit DokumenDitautkan(_id, _cid, msg.sender);
}
```

Validasi yang berlaku di `simpanDokumen`:

| Kondisi | Hasil | Sumber |
|---|---|---|
| ID film belum ada | revert `Error: ID film tidak ditemukan.` | modifier `hanyaPembuat` |
| Film sudah dihapus | revert `Error: Film tidak ditemukan atau sudah dihapus.` | modifier `hanyaPembuat` |
| Bukan pemilik film | revert `Error: Akses ditolak! Hanya pembuat film yang dapat mengubah data.` | modifier `hanyaPembuat` |
| CID kosong | revert `Error: CID dokumen tidak boleh kosong.` | `simpanDokumen` |
| CID lebih dari 100 byte | revert `Error: CID dokumen terlalu panjang.` | `simpanDokumen` |

Batas 100 byte adalah tambahan kelompok agar tidak mengulang temuan F3 di audit (tanpa batas panjang teks). CIDv0 panjangnya 46 karakter dan CIDv1 base32 sekitar 59 karakter, jadi 100 byte cukup longgar.

**Pemeriksaan external call** (sebelum dan sesudah penambahan):

```text
grep -n -E '\.transfer\(|\.call\(|\.call\{|\.send\(|delegatecall|payable|selfdestruct' contracts/Hipelem.sol
→ 0 baris
```

`simpanDokumen` tidak menambah permukaan reentrancy: tidak ada pemanggilan luar dan tidak ada ether.

**Konsekuensi deploy ulang.** Contract berubah, jadi harus di-compile dan di-deploy ulang:

```bash
npx hardhat compile
npx hardhat run scripts/deploy.js --network localhost
```

Setelah itu: perbarui alamat di `app.js` (`alamatKontrak`), `scripts/tambah-film.js`, dan `scripts/perbarui-film.js`. Deploy baru mengulang `totalFilm` dari 0, **film lama hilang**; tambahkan lagi film lewat form sebelum menyimpan CID. Akun yang menambahkan film adalah satu-satunya yang boleh menautkan dokumennya.

Alamat contract hasil deploy: **[ISI]**

### Tahap 3 — Kirim CID lewat form

Kartu **Dokumen Film (IPFS)** (`index.html`, `#seksi-dokumen`) berisi dropdown film (diisi dari data contract, bukan angka ketikan), kolom CID, dan tombol **Simpan CID On-Chain**. Fungsi `kirimDokumen` di `app.js`:

- menolak input kosong dan CID berformat salah **sebelum** pop-up MetaMask (CIDv0 `Qm…` 46 karakter atau CIDv1 base32 `bafy…`; seluruh URL ditolak dengan pesan "salin CID-nya saja");
- menulis lewat **signer** (`dapatkanKontrakTulis`), bukan contract provider yang hanya bisa membaca;
- menampilkan status `signing → pending → confirmed / gagal` dan alasan revert dari contract.

| Bukti | Isi |
|---|---|
| Hash transaksi `simpanDokumen` | [ISI HASH] |
| Tangkapan layar status "Berhasil! CID tersimpan on-chain" | [TEMPEL] |
| Tangkapan layar penolakan akun bukan-pemilik | [TEMPEL] |

### Tahap 4 — Tampilkan dokumen di dashboard dan Live Feed

- **Kartu Dokumen:** `muatDokumen(id)` membaca `dokumenFilm(id)` dan menampilkan link gateway + CID. CID kosong menampilkan "Belum ada dokumen untuk film ini." (kondisi normal). Bila film pernah ditautkan lebih dari satu CID, kartu juga menampilkan **jejak versi** dari event `DokumenDitautkan`.
- **Dashboard film:** setiap kartu film menampilkan baris `Dokumen:` dengan link (atau "belum ada"), dibaca dari contract.
- **Live Feed:** `DokumenDitautkan` didengarkan seperti event lain (histori lewat `queryFilter` + listener `kontrak.on`). Item feed menampilkan judul `Batch #N — Dokumen Ditautkan`, judul dan sutradara film, tanggal WIB + nomor blok + hash tx, pelaku + nama event, dan baris **CID + link gateway**. Item baru muncul di atas tanpa refresh halaman.

Keamanan tampilan: CID dibaca dari blockchain dan bisa diisi siapa pun yang menjadi pemilik film. Karena itu hanya CID berformat valid yang dijadikan link (diberi `encodeURIComponent`, `rel="noopener noreferrer"`); selain itu tampil sebagai teks. Teks lain (judul, sinopsis, CID) selalu melewati `escapeHtml` sebelum masuk ke `innerHTML`.

| Bukti | Isi |
|---|---|
| Tangkapan layar dashboard: link + CID | [TEMPEL] |
| Tangkapan layar dokumen terbuka dari link dashboard | [TEMPEL] |
| Tangkapan layar item Live Feed "Dokumen Ditautkan" (5 baris) | [TEMPEL] |

### Tahap 5 — Verifikasi integritas

1. Bandingkan tiga CID: yang ada di URL dokumen yang terbuka, yang tampil di dashboard, dan yang tersimpan di contract (`dokumenFilm(id)`). Ketiganya harus sama. Hasil: [ISI]
2. **Bukti content addressing:** ubah 1 byte pada salinan dokumen, unggah salinannya; CID harus berbeda walaupun nama file sama. CID asli: [ISI] · CID salinan: [ISI]
3. **Bukti desentralisasi:** buka dokumen lewat dua gateway (ipfs.io dan Pinata); isinya sama.

**Demonstrasi lokal (bukan dokumen kelompok).** Prinsip yang sama dihitung di komputer dengan pustaka `ipfs-only-hash` pada teks contoh dua baris, lalu satu spasi ditambahkan sebelum baris baru:

| Isi | CIDv0 | CIDv1 (raw leaves) |
|---|---|---|
| Teks asli | `QmZtRkjQ1QaFZdFhkB9DQqkrBKg8WYJfJrqgoQGSYqmaLQ` | `bafkreicrw4oau6nmfhv7c37wpykgftcxu5wt443gsgjjq2rqe6riqosuiq` |
| Teks + 1 spasi | `QmPEWpc8x1vrWgbzMYAXmBNu1RzYdSt3vH9Mw62gMqLUe2` | `bafkreifqzwyugxgem5i4iqlespiwu7rxrgjoghru6q4vierliav6pagcvi` |

Perubahan satu byte menghasilkan CID yang sepenuhnya berbeda, sedangkan teks asli dihitung ulang tetap menghasilkan CID yang sama. Inilah alasan pemalsuan ketahuan: file palsu tidak mungkin menghasilkan CID asli. Bila Pinata memakai profil chunking berbeda, CID yang tampil di Pinata untuk file yang sama bisa berbeda dari angka di atas; yang berlaku untuk laporan adalah CID dari Pinata.

### Tahap 6 — Pengujian

**a. Test contract** (`test/Dokumen14.test.ts`), dijalankan bersama test audit: `npx hardhat test test/Dokumen14.test.ts test/Audit13.test.ts`

```text
  Praktikum 14 - Dokumen IPFS (simpanDokumen / dokumenFilm)
    ✔ film baru belum punya dokumen (CID kosong)
    ✔ pemilik BOLEH menyimpan CID; tersimpan on-chain dan memancarkan DokumenDitautkan
    ✔ bukan-pemilik DITOLAK (revert, CID tidak berubah)
    ✔ ID film yang belum ada DITOLAK
    ✔ CID kosong DITOLAK
    ✔ CID terlalu panjang (> 100 byte) DITOLAK
    ✔ film yang sudah dihapus tidak bisa ditautkan dokumen
    ✔ simpan ulang = CID terbaru berlaku; kedua penautan tetap tercatat sebagai jejak versi
    ✔ filter event per film (indexed id) hanya mengembalikan film yang dipilih
    ✔ setelah transfer kepemilikan, pemilik baru yang berhak mengganti dokumen

  (+ 22 test Audit 13, semuanya tetap hijau)
  32 passing
```

**b. Uji frontend otomatis.** Halaman `index.html` + `app.js` dimuat di jsdom dengan MetaMask tiruan yang meneruskan permintaan ke node Hardhat sungguhan, lalu tombol-tombolnya diklik. Hasil: **23 pemeriksaan lulus, 0 gagal**, mencakup: tambah film, ubah status berurutan, penolakan CID kosong dan URL penuh di form, simpan CID, link gateway di kartu/dashboard/feed (feed terisi tanpa reload), jejak versi, penolakan akun bukan-pemilik, judul HTML tampil sebagai teks (bukan elemen), dan CID `javascript:` tidak dijadikan link. Uji ini **bukan pengganti** uji di browser dan MetaMask sungguhan, serta tidak menyentuh Pinata; bagian tersebut dibuktikan lewat tangkapan layar di atas.

**c. Alur penuh dari deploy baru** (dikerjakan di browser, catat hash tiap transaksi):

| Langkah | Hasil/Bukti |
|---|---|
| 1. Deploy baru: dashboard "Belum ada film yang terdaftar." | [TEMPEL] |
| 2. Tambah film dari akun A (film #1, status Belum Tayang, pemilik = A) | hash: [ISI] |
| 3. Upload dokumen ke Pinata (Public), salin CID | [ISI CID] |
| 4. Simpan CID lewat form dari akun A; kartu + feed menampilkan link | hash: [ISI] |
| 5. Ubah 1 byte, upload lagi, simpan CID baru; CID lama masih terbuka lewat gateway | CID baru: [ISI] |
| 6. Filter feed Film #1; reload halaman tidak menimbulkan duplikat | [TEMPEL] |

---

## 5. Jawaban Latihan

**1. Alur penuh satu film + dokumen.** Hash transaksi `simpanDokumen`: [ISI]. CID berpindah dari off-chain ke on-chain pada transaksi `simpanDokumen`: sebelum transaksi itu CID hanya ada di Pinata dan di clipboard; sesudahnya CID tertulis di `dokumenFilm[id]` dan tercatat di event `DokumenDitautkan`. Link di dashboard dapat dipercaya karena dibaca langsung dari contract, bukan ditulis di HTML, dan CID adalah hash isi file; file yang diganti akan menghasilkan CID lain sehingga tidak cocok dengan CID yang tersimpan.

**2. Revert yang disengaja.** (a) Film belum ada → `Error: ID film tidak ditemukan.` (b) Akun bukan-pemilik → `Error: Akses ditolak! Hanya pembuat film yang dapat mengubah data.` (c) CID kosong → `Error: CID dokumen tidak boleh kosong.` String di atas sama persis dengan `require` di `Hipelem.sol` dan sudah terbukti di test (bagian 4, Tahap 6a). Kasus (c) di antarmuka sudah ditolak lebih dulu oleh form sebelum transaksi dibuat. Tangkapan layar pesan revert di browser: [TEMPEL]

**3. Bukti content addressing.** CID asli dan salinan 1-byte disimpan bergantian ke film yang sama (CID: [ISI] lalu [ISI]). Kartu dokumen selalu menampilkan CID terakhir yang disimpan, karena `simpanDokumen` menimpa `dokumenFilm[id]`; versi sebelumnya tetap terlihat di bagian "Jejak versi" yang dibaca dari event. CID lama tetap bisa dibuka lewat gateway karena CID adalah alamat isi, bukan alamat lokasi: selama ada node yang masih menyimpan (pin) file asli itu, CID lama tetap valid. Contract tidak menghapus file; ia hanya berhenti menunjuknya sebagai versi terbaru.

**4. Feed dokumen vs feed status.** Bandingkan item "Dokumen Ditautkan" dengan item "Status Berubah" untuk film yang sama: [TEMPEL TANGKAPAN LAYAR DUA ITEM]. Field yang sumbernya sama: judul dan sutradara (dari `ambilSemuaFilmDetail`, bukan dari event), serta tanggal, nomor blok, dan hash transaksi (dari log event). Field pelaku berasal dari argumen event pada keduanya. Yang hanya ada di item dokumen adalah baris **CID + link gateway**; yang hanya ada di item status adalah "Status baru".

**5. Tanpa event (diskusi).** Bila `DokumenDitautkan` dihapus dari contract, kartu dokumen tetap bekerja karena ia membaca `dokumenFilm(id)` langsung dari state. Yang hilang adalah jejaknya: Live Feed tidak lagi menampilkan penautan dokumen, tidak ada bukti kapan dan oleh siapa sebuah CID ditautkan, dan jejak versi lama (yang dibaca dari event) tidak ada, sebab `dokumenFilm` hanya menyimpan CID terbaru. Event hanya menambah biaya gas log yang kecil, sedangkan nilai audit yang diberikannya besar; karena itu event dipertahankan.

---

## 6. Keamanan

- IPFS bersifat **publik**: siapa pun yang tahu CID bisa mengunduh. Dokumen pribadi atau rahasia harus dienkripsi sebelum diunggah. CID yang sudah tersebar tidak bisa ditarik kembali hanya dengan *unpin*.
- Jangan pernah mengetik seed phrase atau private key ke form web. Transaksi hanya dikonfirmasi lewat pop-up MetaMask.
- Bila memakai API Pinata (opsional), simpan API key/JWT di `.env` dan jangan di-commit (`.env` sudah ada di `.gitignore`). Praktikum ini cukup memakai web UI Pinata tanpa API key.
- Tambahan untuk audit Praktikum 13: `simpanDokumen` menjadi fungsi tulis ketujuh. Ia dijaga `hanyaPembuat`, memvalidasi CID kosong dan terlalu panjang, dan tidak memiliki external call.

## 7. Troubleshooting Singkat

| Gejala | Penyebab / solusi |
|---|---|
| `kontrak.dokumenFilm is not a function` / "Tidak ada kontrak di alamat…" | Alamat di `app.js` masih alamat lama; deploy ulang lalu perbarui alamat di tiga file. |
| `simpanDokumen` revert "ID film tidak ditemukan" | Film belum ditambahkan ulang setelah deploy ulang. |
| Revert "Akses ditolak" | Akun MetaMask aktif bukan pemilik film itu; ganti ke akun yang menambahkan film. |
| Form: "Format CID tidak valid" | Yang ditempel adalah URL atau teks lain; salin hanya CID dari Pinata. |
| Link tidak terbuka / timeout | File diunggah sebagai *Private*, belum ter-pin, atau gateway lambat; coba gateway lain. |
| CID berubah padahal file "sama" | Isi sebenarnya berbeda (misalnya PDF dibuat ulang dengan timestamp); ini bukti content addressing bekerja. |
| Dokumen "hilang" setelah node Hardhat di-restart | File di Pinata tidak hilang; yang hilang adalah CID on-chain karena contract baru. Tambahkan film lagi lalu simpan ulang CID. |

## 8. Checklist Pengumpulan

- [ ] Dokumen terunggah ke IPFS (Public) dan berstatus Pinned
- [ ] CID tersimpan lewat transaksi `simpanDokumen` (hash dicatat)
- [ ] Tangkapan layar dashboard (link + CID) dan dokumen terbuka dari gateway
- [ ] Tangkapan layar Live Feed "Dokumen Ditautkan" (5 baris)
- [ ] Verifikasi CID link = dashboard = contract
- [ ] Repo GitHub diperbarui: `Hipelem.sol`, `app.js`, `index.html`, `test/Dokumen14.test.ts`, `laporan-ipfs.md`, catatan CID
