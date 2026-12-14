# LAPORAN LENGKAP PROYEK dApp HIPELEM — Registri Film Berbasis Blockchain

**Mata Kuliah:** Teknologi & Rekayasa Blockchain (Berbasis Proyek)
**Kelompok / Anggota:** [ISI NAMA KELOMPOK DAN ANGGOTA — pada UTS tercatat sebagai Kelompok 3]
**Repositori:** [ISI LINK GITHUB]
**Link publik (Netlify):** https://graceful-malabi-e2fe3e.netlify.app *(sesuaikan bila berubah)*
**Contract di Sepolia:** [ISI ALAMAT] · **Etherscan:** `https://sepolia.etherscan.io/address/[ISI ALAMAT]`

> Laporan ini merangkum seluruh pengerjaan dari awal: menulis smart contract di **Remix IDE**, memindahkannya ke **Hardhat**, membuat **frontend** (baca, tulis, event), **audit keamanan**, **dokumen IPFS**, sampai **deploy ke Sepolia** dan **Netlify**. Laporan rinci per praktikum ada di `laporan-audit.md`, `laporan-ipfs.md`, dan `laporan-sepolia.md`. Bagian bertanda `[ISI]` / `[TEMPEL]` diisi dengan data dan tangkapan layar milik kelompok.
---
UI UX
![alt text](<../photo/Screenshot 2026-12-14 050329.png>) ![alt text](<../photo/Screenshot 2026-12-14 050354.png>) ![alt text](<../photo/Screenshot 2026-12-14 050417.png>) ![alt text](<../photo/Screenshot 2026-12-14 050542.png>) ![alt text](<../photo/Screenshot 2026-12-14 050601.png>) ![alt text](<../photo/Screenshot 2026-12-14 050628.png>) ![alt text](<../photo/Screenshot 2026-12-14 050656.png>)
---

## Daftar Isi

1. [Ringkasan Proyek](#1-ringkasan-proyek)
2. [Tahap 0 — Smart Contract di Remix IDE](#2-tahap-0--smart-contract-di-remix-ide)
3. [Tahap 1 — Persiapan Lingkungan](#3-tahap-1--persiapan-lingkungan)
4. [Tahap 2 — Proyek Hardhat](#4-tahap-2--proyek-hardhat)
5. [Tahap 3 — Jaringan Lokal, MetaMask, dan Deploy](#5-tahap-3--jaringan-lokal-metamask-dan-deploy)
6. [Tahap 4 (P10) — Frontend: Membaca Data](#6-tahap-4-p10--frontend-membaca-data)
7. [Tahap 5 (P11) — Menulis Data](#7-tahap-5-p11--menulis-data)
8. [Tahap 6 (P12) — Event dan Live Feed](#8-tahap-6-p12--event-dan-live-feed)
9. [Tahap 7 (P13) — Audit Keamanan](#9-tahap-7-p13--audit-keamanan)
10. [Tahap 8 (P14) — Dokumen di IPFS](#10-tahap-8-p14--dokumen-di-ipfs)
11. [Tahap 9 (P15) — Deploy ke Sepolia dan Netlify](#11-tahap-9-p15--deploy-ke-sepolia-dan-netlify)
12. [Kendala dan Solusi](#12-kendala-dan-solusi)
13. [Struktur Repositori dan Perintah Ringkas](#13-struktur-repositori-dan-perintah-ringkas)
14. [Kesimpulan](#14-kesimpulan)
15. [Checklist Bukti](#15-checklist-bukti)
16. [Lampiran: Referensi Contract](#16-lampiran-referensi-contract)

---

## 1. Ringkasan Proyek

**Hipelem** adalah registri film di blockchain: setiap film (judul, sutradara, durasi, sinopsis, genre, status tayang) dicatat di smart contract, sehingga datanya publik, tidak bisa diubah sembarang orang, dan setiap perubahan tercatat sebagai event.

**Fitur utama**

| Fitur | Keterangan |
|---|---|
| Tambah film | siapa pun boleh mendaftarkan film; pendaftar menjadi pemilik film itu |
| Ubah data film dan sinopsis | hanya pemilik film |
| Status tayang | Belum Tayang → Segera Tayang → Sedang Tayang (berurutan) |
| Transfer kepemilikan | hanya pemilik; film berpindah ke alamat lain |
| Hapus film | *soft delete* (`ada = false`) |
| Dokumen film | CID file di IPFS disimpan on-chain |
| Live Feed | event contract tampil di dashboard, bisa difilter per film |

**Teknologi:** Solidity ^0.8.20 (dikompilasi solc 0.8.34), Hardhat 3, Ethers.js v6, MetaMask, IPFS (Pinata), Etherscan, Netlify.

**Arsitektur**

```text
   Browser (dashboard)                         Blockchain                     Off-chain
 ┌──────────────────────┐  ethers.js   ┌────────────────────────┐
 │ index.html + app.js  │────────────▶ │  contract Hipelem      │         ┌───────────────┐
 │  (Netlify / lokal)   │◀──────────── │  (Hardhat Local atau   │         │  IPFS (Pinata) │
 └─────────▲────────────┘   event/baca │   Sepolia)             │         │  file dokumen  │
           │ tanda tangan transaksi     └──────────▲─────────────┘         └──────▲────────┘
           │                                       │ simpanDokumen(id, CID)        │ CID
        MetaMask ────────────────────────────────────┘◀────────────────────────────┘
```

**Peta praktikum ke fitur**

| Tahap | Praktikum | Hasil utama | File kunci |
|---|---|---|---|
| 0 | Remix (UTS) | contract + pengujian di Remix VM | `Hipelem.sol` |
| 1–3 | Hardhat | proyek, compile, node lokal, deploy | `hardhat.config.ts`, `scripts/deploy.js` |
| 4 | P10 | dashboard membaca data | `index.html`, `app.js` |
| 5 | P11 | tambah/ubah/transfer/status dari browser | `app.js` |
| 6 | P12 | event dan Live Feed | `app.js` |
| 7 | P13 | audit akses + perbaikan status berurutan | `test/Audit13.test.ts`, `laporan-audit.md` |
| 8 | P14 | dokumen di IPFS | `Hipelem.sol`, `test/Dokumen14.test.ts`, `laporan-ipfs.md` |
| 9 | P15 | Sepolia + Netlify | `scripts/deploy.js`, `scripts/siapkan-netlify.js`, `laporan-sepolia.md` |

---

## 2. Tahap 0 — Smart Contract di Remix IDE

Contract pertama kali ditulis dan diuji di **Remix IDE** (`remix.ethereum.org`) sebelum dipindah ke proyek Hardhat. Pada UTS contract bernama `HipelemMovieRegistry`; di proyek Hardhat menjadi `Hipelem`.

### 2.1 Rancangan data

| Elemen | Fungsi |
|---|---|
| `enum Genre` | pilihan genre (Action, Comedy, Drama, Horror, Romance, SciFi, Thriller, Documentary); di Remix tampil sebagai angka 0–7 |
| `enum StatusFilm` | BelumTayang, SegeraTayang, SedangTayang (ditambah pada tahap lanjut) |
| `struct Film` | id, judul, sutradara, durasiMenit, sinopsis, genre, pembuat, ada, status |
| `mapping idKeIndex` | ID film → posisi di array, agar pencarian langsung |
| `mapping listFilmBioskop` | alamat pemilik → daftar ID film miliknya |
| `modifier hanyaPembuat(id)` | pengaman akses per film (cek ID ada, film belum dihapus, pengirim = pembuat) |
| `event` | `FilmDitambahkan`, `FilmDiubah`, `FilmDiperbarui`, `KepemilikanDipindah`, `FilmDihapus` (kemudian `StatusBerubah`, `DokumenDitautkan`) |

### 2.2 Langkah di Remix

1. Buka `https://remix.ethereum.org`. Di panel **File Explorer**, buat file baru `Hipelem.sol` lalu tempel kode contract.
2. Buka tab **Solidity Compiler**, pilih versi 0.8.20 atau lebih baru, klik **Compile**. Pastikan tanda centang hijau muncul.
3. Buka tab **Deploy & Run Transactions**. Pilih *Environment*: **Remix VM** (jaringan simulasi di browser, akun sudah berisi 100 ETH), lalu klik **Deploy**.
4. Uji fungsi di bagian *Deployed Contracts*:
   - `tambahFilm`: isi judul, sutradara, durasi, sinopsis, dan genre (angka) lalu **transact**. Lihat log di terminal Remix: event `FilmDitambahkan` tercatat.
   - `ambilSemuaFilmDetail` dan `totalFilm`: baca data (tanpa biaya gas).
   - Ganti akun pada dropdown *Account*, lalu coba `perbaruiFilm` dari akun lain. Transaksi harus **revert** dengan pesan `Akses ditolak! Hanya pembuat film yang dapat mengubah data.`
   - Uji validasi: judul kosong atau durasi 0 pada `tambahFilm` harus revert.
5. Setelah semua fungsi berjalan, salin source code ke folder `contracts/` proyek Hardhat (Tahap 2).

| Bukti | Isi |
|---|---|
| Compile sukses di Remix | [TEMPEL TANGKAPAN LAYAR] |
| Deploy di Remix VM | [TEMPEL] |
| `tambahFilm` + event di log | [TEMPEL] |
| `ambilSemuaFilmDetail` menampilkan data | [TEMPEL] |
| Uji revert akun lain | [TEMPEL] |
| *(UTS: 10 tangkapan layar pengujian Remix; gunakan yang paling mewakili)* | [TEMPEL] |

---

## 3. Tahap 1 — Persiapan Lingkungan

1. Periksa Node.js dan npm di terminal:
   ```bash
   node -v
   npm -v
   ```
   Perhatikan penulisan: `npm -v` memakai spasi. Ketikan `npm-v` (tanpa spasi) tidak dikenali sistem, seperti terlihat pada tangkapan layar.
2. Bila belum terpasang, pasang Node.js dari `https://nodejs.org/en/download`.

Hasil pada komputer kelompok: Node.js **v24.22.1** dan npm **11.19.1**.

<img src="photo/image.png" width="60%" alt="node -v dan npm -v">

---

## 4. Tahap 2 — Proyek Hardhat

```bash
cd ptmn9
mkdir dApps && cd dApps
npm init -y
npm install --save-dev hardhat
npx hardhat --init
```

1. `npx hardhat --init` membuat kerangka proyek Hardhat 3 (pilih template TypeScript + Mocha + Ethers, sehingga `hardhat-toolbox-mocha-ethers`, `hardhat-verify`, dan `hardhat-keystore` ikut terpasang).
2. Salin source contract dari Remix ke `contracts/Hipelem.sol`. Pada tahap awal, file kontrak di folder `contracts` bernama `uts.sol`, kemudian diganti menjadi `Hipelem.sol`.
3. Compile:
   ```bash
   npx hardhat compile
   ```
   Hasil: `Compiled 1 Solidity file with solc 0.8.34 (evm target: osaka)`.

<img src="photo/image-1.png" width="80%" alt="npx hardhat compile berhasil">

4. File contoh bawaan Hardhat (`test/Counter.ts`, `ignition/modules/Counter.ts`) tidak dipakai Hipelem dan menyebabkan test gagal; keduanya dihapus (lihat bagian 12).

---

## 5. Tahap 3 — Jaringan Lokal, MetaMask, dan Deploy

### 5.1 Menjalankan node lokal

```bash
npx hardhat node
```

Node ini membuat 20 akun uji, masing-masing berisi **10.000 ETH**, lengkap dengan private key-nya. Terminal ini dibiarkan terbuka selama bekerja; bila ditutup, semua kontrak dan data di jaringan lokal hilang.

<img src="photo/image copy.png" width="80%" alt="npx hardhat node">

> Private key akun-akun ini **publik** dan hanya untuk jaringan lokal. Jangan pernah dipakai di jaringan sungguhan (terdapat peringatan `Funds sent on live network ... WILL BE LOST` di terminal).

### 5.2 Menyiapkan MetaMask

1. Tambah jaringan kustom **Hardhat Local**: RPC `http://127.0.0.1:8545`, Chain ID `31337`, simbol ETH.
2. Impor satu akun Hardhat ke MetaMask lewat *Import account* (private key dari terminal node).

### 5.3 Deploy

```bash
npx hardhat run scripts/deploy.js --network localhost
```

Skrip mencetak jaringan, deployer, saldo, **alamat contract**, hash transaksi deploy, blok, dan gas (deploy Hipelem memakai sekitar 3,6 juta unit gas). Alamat contract dipakai oleh frontend.

| Hasil deploy lokal | Nilai |
|---|---|
| Alamat contract | [ISI, contoh pada tangkapan layar: `0x5FbDB2315678afecb367f032d93F642f64180aa3`] |
| Gas terpakai | 3640795 |

### 5.4 Uji data lewat skrip

```bash
npx hardhat run scripts/tambah-film.js --network localhost
```

Hasil: `Film ditambahkan. Total: 1`. Skrip ini hanya dipakai pada tahap awal; setelah frontend tulis (P11) selesai, film ditambahkan lewat form.

<img src="photo/image copy 2.png" width="85%" alt="deploy dan tambah-film">

Log node memperlihatkan pemanggilan fungsi baca dari frontend:

<img src="photo/image copy 3.png" width="85%" alt="log hardhat node: eth_call ambilSemuaFilmDetail">

---

## 6. Tahap 4 (P10) — Frontend: Membaca Data

Frontend adalah satu halaman statis: `index.html` (tampilan) dan `app.js` (logika dengan **Ethers.js v6**, dimuat dari CDN).

**Cara kerja pembacaan**

1. `app.js` membuat `BrowserProvider` dari MetaMask (`window.ethereum`).
2. Contract diinisialisasi dengan **ABI** (daftar fungsi dan event) dan alamat hasil deploy: `new ethers.Contract(alamat, abi, provider)`.
3. `ambilSemuaFilmDetail()` mengembalikan seluruh film dalam satu panggilan (view, tanpa gas); hasilnya dirender menjadi kartu di halaman. Semua teks dari blockchain di-*escape* sebelum masuk ke HTML (cegah injeksi).
4. `totalFilm` menampilkan jumlah film; tombol **Refresh Data** memuat ulang.

**Menjalankan frontend lokal**

```bash
npx serve -l 3000
```

Halaman dibuka di `http://localhost:3000`.

<img src="photo/image copy 4.png" width="85%" alt="npx serve">

**Hasil tampilan awal (P10):** dashboard menampilkan *Total Film Terdaftar* dan daftar film dari contract.

<img src="photo/image copy 5.png" width="85%" alt="dashboard awal: Total Film Terdaftar 1">

---

## 7. Tahap 5 (P11) — Menulis Data

Berbeda dengan membaca, **menulis** mengubah state blockchain dan harus **ditandatangani** akun lewat MetaMask serta membayar gas. Karena itu contract perlu disambungkan ke *signer*: `kontrak.connect(await provider.getSigner())`.

**Alur satu transaksi tulis (dipakai semua form)**

```text
form diisi → validasi di browser → pop-up MetaMask (Confirm)
   → "Menunggu tanda tangan" → "Pending" → tx.wait() → "Berhasil" / "Gagal"
   → dashboard dimuat ulang
```

| Form | Fungsi contract | Aturan |
|---|---|---|
| Tambah Film | `tambahFilm` | semua akun boleh; judul, sutradara, sinopsis tidak boleh kosong, durasi > 0 |
| Update Film | `perbaruiFilm` | hanya pemilik film |
| Status Film | `ubahStatusFilm` | hanya pemilik; berurutan Belum → Segera → Sedang |
| Transfer | `transferKepemilikanFilm` | hanya pemilik; penerima bukan `0x000…` |

**Validasi dan keamanan di frontend**

- Input kosong, durasi ≤ 0, ID tidak valid, dan alamat penerima salah ditolak **sebelum** MetaMask muncul.
- Pesan revert dari contract (misalnya "Akses ditolak!") ditampilkan kepada pengguna.
- Sebelum mengirim, `app.js` memeriksa bahwa jaringan didukung dan **ada kontrak di alamat tujuan** (`getCode`). Pemeriksaan ini penting: tanpa itu, transaksi ke alamat kosong tetap tampak "berhasil" padahal tidak menyimpan apa pun (lihat bagian 12, kendala 2).

| Bukti | Isi |
|---|---|
| Form Tambah Film berhasil + hash | [TEMPEL + ISI HASH] |
| Pop-up MetaMask saat Confirm | [TEMPEL] |
| Film muncul di dashboard (status Belum Tayang) | [TEMPEL] |
| Update, ubah status, transfer berhasil | [TEMPEL + ISI HASH] |

---

## 8. Tahap 6 (P12) — Event dan Live Feed

Setiap perubahan penting memancarkan **event** yang tersimpan di log blockchain. Dashboard membaca event itu untuk menampilkan jejak aktivitas.

| Event | Dipancarkan oleh | Isi penting |
|---|---|---|
| `FilmDitambahkan` | `tambahFilm` | id, judul, sutradara, durasi, sinopsis, genre, pembuat |
| `FilmDiubah` | `perbaruiFilm` | data baru film |
| `FilmDiperbarui` | `perbaruiSinopsisFilm` | sinopsis baru |
| `KepemilikanDipindah` | `transferKepemilikanFilm` | id, pemilik lama, pemilik baru |
| `FilmDihapus` | `hapusFilm` | id, pembuat |
| `StatusBerubah` | `ubahStatusFilm` | id, status baru, pelaku |
| `DokumenDitautkan` | `simpanDokumen` | id, CID, pelaku |

**Cara kerja Live Feed**

1. **Histori:** `queryFilter` membaca event lama; digabung, diurutkan menurut blok dan indeks, lalu ditampilkan dengan yang terbaru di atas.
2. **Langsung:** `kontrak.on(namaEvent, handler)` menambah item baru tanpa me-refresh halaman.
3. **Filter per film:** dropdown memfilter berdasarkan `id` (parameter `indexed`).
4. Tiap item menampilkan judul film, tanggal dan jam WIB, nomor blok, hash transaksi, pelaku, dan nama event.

| Bukti | Isi |
|---|---|
| Live Feed memuat beberapa jenis event | [TEMPEL] |
| Filter per film dan reload tanpa duplikat | [TEMPEL] |

---

## 9. Tahap 7 (P13) — Audit Keamanan

Rincian lengkap ada di `laporan-audit.md`. Ringkasan:

- **Inventaris:** 6 fungsi tulis (kemudian 7 setelah `simpanDokumen`). Lima di antaranya dijaga `hanyaPembuat`; `tambahFilm` memang terbuka, tetapi inputnya divalidasi.
- **Uji akses:** bukan-pemilik ditolak di seluruh fungsi yang dijaga; ID tidak ada dan film terhapus juga ditolak.
- **Reentrancy:** tidak berlaku. Pencarian `.transfer(`, `.call(`, dan `payable` menghasilkan 0 baris; contract tidak menyimpan ether.
- **Kebersihan repo:** tidak ada private key atau seed phrase; `.env` ada di `.gitignore`; frontend meng-*escape* data sebelum ditampilkan.

| ID | Temuan | Tingkat | Status |
|---|---|---|---|
| F1 | Urutan status bisa dilompati dan dimundurkan | Sedang | **Diperbaiki** (status wajib berurutan, Sedang Tayang = status akhir) |
| F2 | Transfer kepemilikan satu langkah, bisa salah alamat atau ke alamat contract | Sedang | Ditunda (butuh pola dua langkah) |
| F3 | Tidak ada batas panjang teks | Rendah | Ditunda |
| F4 | Reentrancy | Info | Tidak berlaku |

**Pengujian otomatis:**

```bash
npx hardhat test
```

Hasil: **32 lulus** (22 test audit di `Audit13.test.ts` + 10 test dokumen di `Dokumen14.test.ts`).

| Bukti | Isi |
|---|---|
| Output `npx hardhat test` = 32 passing | [TEMPEL] |
| Uji akun bukan-pemilik dari frontend | [TEMPEL] |

---

## 10. Tahap 8 (P14) — Dokumen di IPFS

Rincian lengkap ada di `laporan-ipfs.md`. Prinsipnya **hash-on-chain**: file besar disimpan off-chain di IPFS, sedangkan blockchain hanya menyimpan **CID** (sidik jari isi file).

**Alur**

```text
dokumen.pdf → upload Pinata (Public, Pinned) → CID
   → simpanDokumen(id, CID) [MetaMask] → dokumenFilm[id] + event DokumenDitautkan
   → dashboard membaca CID dari contract → link ke gateway IPFS
```

**Langkah**

1. Upload dokumen ke Pinata dengan jaringan **Public**; salin **CID** (bukan URL penuh).
2. Pada kartu **Dokumen Film (IPFS)**, pilih film, tempel CID, klik **Simpan CID On-Chain**, konfirmasi di MetaMask.
3. Kartu dokumen dan kartu film menampilkan link; Live Feed mencatat `DokumenDitautkan`.
4. **Bukti content addressing:** ubah 1 byte pada file, upload lagi; **CID berubah total**. CID lama tetap bisa dibuka, dan "Jejak versi" memperlihatkan seluruh CID yang pernah ditautkan.

**Pengaman:** hanya pemilik film yang boleh menyimpan CID; CID kosong atau lebih dari 100 byte ditolak; frontend hanya menjadikan link untuk CID berformat valid (`Qm…` atau `bafy…`), sehingga CID berbahaya seperti `javascript:` hanya tampil sebagai teks.

| Bukti | Isi |
|---|---|
| Dokumen di Pinata (Public, Pinned) + CID | [TEMPEL + ISI CID] |
| Hash transaksi `simpanDokumen` | [ISI] |
| Link dokumen terbuka dari dashboard | [TEMPEL] |
| CID asli vs CID setelah ubah 1 byte | [ISI] vs [ISI] |

---

## 11. Tahap 9 (P15) — Deploy ke Sepolia dan Netlify

Rincian lengkap ada di `laporan-sepolia.md`. Tujuannya: dApp **live di jaringan publik** dengan link yang bisa dibuka siapa saja.

### 11.1 Persiapan

| Langkah | Hasil |
|---|---|
| Akun MetaMask baru khusus praktikum (bukan akun Hardhat) | alamat `0x077261b4d8d2eCCE927Eb6DF84392DE43cb9ebc` |
| Sepolia ETH (faucet / transfer) | saldo 0,0472 SepoliaETH pada tangkapan layar dashboard; sumber: [ISI] |
| RPC Sepolia (Alchemy: Ethereum Sepolia diaktifkan) | RPC OK, Chain ID 11155111 |
| API key Etherscan | key terbuat; kuota paket gratis 5 panggilan/detik, 100.000 panggilan/hari |

### 11.2 Menyimpan rahasia dengan aman

Tiga nilai rahasia disimpan di **keystore Hardhat** (terenkripsi dengan password), bukan di file proyek:

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat keystore set ETHERSCAN_API_KEY
npx hardhat keystore list
```

`hardhat.config.ts` membacanya lewat `configVariable(...)`. Tidak ada `.env` dan tidak ada kunci di repo.

### 11.3 Pengecekan, deploy, dan verifikasi

```bash
npx hardhat run scripts/cek-sepolia.js --network sepolia      # RPC, akun, saldo, API key
npx hardhat run scripts/deploy.js --network sepolia            # deploy
npx hardhat verify --network sepolia <alamat-contract>         # verifikasi source di Etherscan
```

- `cek-sepolia.js` hanya membaca: memeriksa RPC (Chain ID 11155111), alamat deployer (harus sama dengan akun MetaMask), saldo, dan API key Etherscan.
- `deploy.js` menolak jalan bila deployer adalah akun Hardhat #0 (kunci publik) atau saldo 0, lalu mencetak alamat, hash, blok, dan menyimpan `deployments/sepolia.json`.
- `verify` membuat source code contract terbaca di tab **Contract** Etherscan.

| Bukti | Isi |
|---|---|
| Hasil `cek-sepolia.js` (RPC, akun, saldo, API key) | [TEMPEL] |
| Output deploy: alamat, hash, blok | [ISI] |
| Etherscan: contract terverifikasi + Read Contract `totalFilm()` | [TEMPEL] |

### 11.4 Frontend publik di Netlify

1. `app.js` memiliki peta `JARINGAN`: alamat contract dipilih otomatis dari Chain ID MetaMask (31337 = lokal, 11155111 = Sepolia). Alamat dan blok deploy Sepolia diisi di entri `11155111`.
2. `node scripts/siapkan-netlify.js` membuat folder `dist/netlify` berisi **hanya** `index.html`, `app.js`, `global.css`; membuang entri jaringan lokal; dan memindai rahasia (kunci 64 heks, `PRIVATE_KEY`, `mnemonic`, RPC berisi API key, alamat lokal).
3. Folder `dist/netlify` diseret ke `app.netlify.com/drop`.
4. Di Sepolia, hash transaksi, alamat contract, dan item feed berupa link ke Etherscan.

Bukti dari tangkapan layar: halaman Netlify terhubung ke **Sepolia (Chain ID 11155111)** dengan alamat `0x07726…b9ebc` dan saldo 0,0472 ETH.

### 11.5 Uji dua akun dari link publik

| # | Langkah | Hash transaksi |
|---|---|---|
| 1 | Akun A: Tambah Film (Film #1, Belum Tayang) | [ISI] |
| 2 | Akun A: ubah status ke Segera Tayang | [ISI] |
| 3 | Akun A: transfer Film #1 ke akun B | [ISI] |
| 4 | Akun B: ubah status ke Sedang Tayang | [ISI] |
| 5 | Akun B: simpan CID dokumen | [ISI] |
| 6 | Etherscan Read Contract: `totalFilm()` dan `dokumenFilm(1)` | [TEMPEL] |

---

## 12. Kendala dan Solusi

| # | Kendala | Penyebab | Solusi |
|---|---|---|---|
| 1 | `npm-v` tidak dikenali | spasi hilang | ketik `npm -v` |
| 2 | **Film sudah ditambahkan tapi tidak muncul**; dashboard menulis "Gagal membaca" | tidak ada contract di alamat yang dipakai (node Hardhat di-restart atau deploy ke jaringan lain). Transaksi ke alamat kosong tetap tampak sukses, sehingga tidak ada yang tersimpan; membaca dari alamat itu menghasilkan `BAD_DATA` | deploy ulang dengan `--network localhost`, ganti alamat di `app.js`, tambahkan film lagi. `app.js` kini memeriksa `getCode` dan memberi pesan jelas |
| 3 | ABI frontend tidak cocok dengan contract (nama fungsi dan event berbeda) | ABI ditulis dari contoh, bukan dari `Hipelem.sol` | ABI disamakan dengan contract (`perbaruiFilm`, `transferKepemilikanFilm`, event yang benar) |
| 4 | Peringatan `hre.network.connect() is deprecated` | API lama Hardhat | skrip deploy memakai `network.create()` |
| 5 | Setelah restart node, MetaMask bermasalah soal nonce | riwayat transaksi lama tidak cocok dengan node baru | MetaMask → Settings → Advanced → *Clear activity tab data* |
| 6 | `npx hardhat test`: 2 test gagal | file contoh `test/Counter.ts` mengetes contract `Counter` yang tidak ada | hapus `test/Counter.ts` dan `ignition/modules/Counter.ts` |
| 7 | Dropdown status mengizinkan lompatan, padahal contract menolak | temuan audit F1 | aturan status berurutan di contract + validasi di frontend |
| 8 | Form IPFS menolak URL penuh | form hanya menerima CID | salin CID dari Pinata, bukan URL |
| 9 | `keystore set` kedua: *key already exists* | nilai sudah tersimpan | tidak perlu diulang; untuk menimpa pakai `--force` |
| 10 | Faucet menolak: QuickNode (butuh saldo ETH mainnet), Chainlink (butuh 1 LINK di mainnet), PoW (IP terdeteksi hosting/VPN) | syarat anti-bot faucet; syarat ini sering berubah | menggunakan alternatif lain hingga saldo Sepolia diperoleh; sumber akhir: [ISI] |
| 11 | Saldo akun Hardhat 10.000 ETH tetapi 0 di Sepolia | saldo per jaringan terpisah; 10.000 ETH hanya milik node lokal | saldo Sepolia hanya dari faucet atau transfer |

---

## 13. Struktur Repositori dan Perintah Ringkas

```text
ptmn9/
├── laporan-lengkap.md        ← laporan ini
├── laporan-audit.md          ← P13
├── laporan-ipfs.md           ← P14
├── laporan-sepolia.md        ← P15
├── photo/                    ← tangkapan layar
└── dApps/
    ├── contracts/Hipelem.sol
    ├── scripts/              deploy.js · cek-sepolia.js · siapkan-netlify.js · tambah-film.js · perbarui-film.js
    ├── test/                 Audit13.test.ts · Dokumen14.test.ts
    ├── deployments/          sepolia.json (data publik)
    ├── index.html · app.js · global.css
    └── hardhat.config.ts · package.json · .gitignore
```

| Tujuan | Perintah |
|---|---|
| Compile | `npx hardhat compile` |
| Test | `npx hardhat test` |
| Node lokal | `npx hardhat node` |
| Deploy lokal | `npx hardhat run scripts/deploy.js --network localhost` |
| Frontend lokal | `npx serve -l 3000` |
| Rahasia Sepolia | `npx hardhat keystore set <NAMA>` / `keystore list` |
| Cek koneksi Sepolia | `npx hardhat run scripts/cek-sepolia.js --network sepolia` |
| Deploy Sepolia | `npx hardhat run scripts/deploy.js --network sepolia` |
| Verifikasi Etherscan | `npx hardhat verify --network sepolia <alamat>` |
| Siapkan Netlify | `node scripts/siapkan-netlify.js` |

---

## 14. Kesimpulan

1. Contract **Hipelem** berhasil dikembangkan dari Remix, dipindah ke Hardhat, diuji (32 test lulus), dan di-deploy ke **Sepolia**, dengan frontend publik di Netlify.
2. Pengaman akses per film (`hanyaPembuat`) bekerja untuk lima fungsi tulis; audit menemukan satu celah yang diperbaiki (urutan status) dan dua temuan yang ditunda.
3. **Hash-on-chain** dengan IPFS memungkinkan dokumen besar terhubung ke blockchain tanpa biaya gas besar, dan perubahan 1 byte pada file mengubah CID sepenuhnya.
4. Pelajaran terpenting: transaksi ke alamat tanpa contract tidak gagal tetapi juga tidak menyimpan apa pun, sehingga frontend harus memeriksa keberadaan contract sebelum menulis; rahasia (kunci, API key) tidak boleh ada di repo; dan saldo testnet harus diperoleh dari faucet, bukan otomatis seperti di jaringan lokal.
5. Pengembangan lanjutan: transfer dua langkah (konfirmasi penerima), batas panjang teks, dan persiapan **pitch dan demo (P16)** dari link publik.

---

## 15. Checklist Bukti

| Bukti | Sumber | Status |
|---|---|---|
| Node.js dan npm | `photo/image.png` | ✔ ada |
| `npx hardhat compile` | `photo/image-1.png` | ✔ ada |
| `npx hardhat node` (20 akun) | `photo/image copy.png` | ✔ ada |
| Deploy + `tambah-film` | `photo/image copy 2.png` | ✔ ada |
| Log node: pembacaan data | `photo/image copy 3.png` | ✔ ada |
| `npx serve` | `photo/image copy 4.png` | ✔ ada |
| Dashboard awal | `photo/image copy 5.png` | ✔ ada |
| Remix: compile, deploy, uji | tangkapan layar UTS | [TEMPEL] |
| Tulis data + pop-up MetaMask | browser | [TEMPEL] |
| Live Feed | browser | [TEMPEL] |
| `npx hardhat test` = 32 passing | terminal | [TEMPEL] |
| Dokumen IPFS + CID + link | Pinata/browser | [TEMPEL] |
| `cek-sepolia.js`, output deploy Sepolia | terminal | [TEMPEL] |
| Etherscan: contract terverifikasi, Read Contract | browser | [TEMPEL] |
| Dashboard Netlify di Sepolia | tangkapan layar Netlify | ✔ ada (simpan di `photo/`) |
| Uji dua akun + hash | browser/Etherscan | [TEMPEL] |

---

## 16. Lampiran: Referensi Contract

**Fungsi tulis**

| Fungsi | Pemanggil | Event |
|---|---|---|
| `tambahFilm(judul, sutradara, durasiMenit, sinopsis, genre)` | siapa saja | `FilmDitambahkan` |
| `perbaruiSinopsisFilm(id, sinopsisBaru)` | pemilik film | `FilmDiperbarui` |
| `perbaruiFilm(id, judul, sutradara, durasiMenit, sinopsis, genre)` | pemilik film | `FilmDiubah` |
| `transferKepemilikanFilm(id, pemilikBaru)` | pemilik film | `KepemilikanDipindah` |
| `ubahStatusFilm(id, statusBaru)` | pemilik film (berurutan) | `StatusBerubah` |
| `hapusFilm(id)` | pemilik film | `FilmDihapus` |
| `simpanDokumen(id, cid)` | pemilik film | `DokumenDitautkan` |

**Fungsi baca (tanpa gas):** `totalFilm`, `ambilSemuaFilmDetail`, `ambilDetailFilmById`, `ambilFilmBerdasarkanAlamat`, `dokumenFilm`, `listFilmBioskop`, `genreToString`, `statusToString`.

**Pesan revert utama:** `Error: ID film tidak ditemukan.` · `Error: Film tidak ditemukan atau sudah dihapus.` · `Error: Akses ditolak! Hanya pembuat film yang dapat mengubah data.` · `Error: Status harus berurutan.` · `Error: CID dokumen tidak boleh kosong.`

**Genre (angka di Remix/ABI):** 0 Action · 1 Comedy · 2 Drama · 3 Horror · 4 Romance · 5 SciFi · 6 Thriller · 7 Documentary
**Status:** 0 Belum Tayang · 1 Segera Tayang · 2 Sedang Tayang
