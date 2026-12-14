// app.js — dApp Hipelem (Ethers.js v6, tanpa top-level await)
// ABI di bawah ini SUDAH disamakan dengan contracts/Hipelem.sol

const elDaftar = document.getElementById("daftar");
const elJumlah = document.getElementById("jumlah");
const elTambah = document.getElementById("elTambah");
const elUpdate = document.getElementById("elUpdate");
const elStatusTx = document.getElementById("elStatusTx");
const elTransfer = document.getElementById("elTransfer");
const elFeed = document.getElementById("elFeed");
const elDokumen = document.getElementById("dokumen");
const elSimpanDokumen = document.getElementById("elSimpanDokumen");

// ===== Konfigurasi jaringan (Praktikum 15) =====
// Satu frontend, dua jaringan: alamat contract dipilih otomatis dari Chain ID MetaMask.
// Varian publik (Netlify) dibuat oleh `node scripts/siapkan-netlify.js`, yang membuang blok
// antara penanda LOKAL-MULAI/LOKAL-SELESAI agar tidak ada alamat lokal di frontend publik.
const JARINGAN = {
  // [LOKAL-MULAI]
  31337: {
    nama: "Hardhat Local",
    alamat: "0x5FbDB2315678afecb367f032d93F642f64180aa3", // hasil deploy lokal terakhir — ganti bila deploy ulang
    blokAwal: 0,
    explorer: null,
  },
  // [LOKAL-SELESAI]
  11155111: {
    nama: "Sepolia",
    alamat: "0x02ebd036e4b62D2F6222294C1e600e1729e9b8F8", // ISI: alamat contract hasil `npx hardhat run scripts/deploy.js --network sepolia`
    blokAwal: 12329226, // ISI: blok deploy (dicetak skrip deploy) agar histori feed tidak dibaca dari blok 0
    explorer: "https://sepolia.etherscan.io",
  },
};

// Hanya fungsi & event yang BENAR-BENAR ada di Hipelem.sol
const abi = [
  "function totalFilm() view returns (uint256)",
  "function ambilSemuaFilmDetail() view returns (tuple(uint256 id, string judul, string sutradara, uint256 durasiMenit, string sinopsis, string genreStr, address pembuat, bool ada, string statusStr)[])",
  "function ambilDetailFilmById(uint256 _id) view returns (uint256 id, string judul, string sutradara, uint256 durasiMenit, string sinopsis, string genreStr, address pembuat)",
  "function tambahFilm(string _judul, string _sutradara, uint256 _durasiMenit, string _sinopsis, uint8 _genre)",
  "function perbaruiFilm(uint256 _id, string _judul, string _sutradara, uint256 _durasiMenit, string _sinopsis, uint8 _genre)",
  "function transferKepemilikanFilm(uint256 _id, address _pemilikBaru)",
  "function ubahStatusFilm(uint256 _id, uint8 _statusBaru)",
  "function hapusFilm(uint256 _id)",
  "function dokumenFilm(uint256) view returns (string)",
  "function simpanDokumen(uint256 _id, string _cid)",
  "event FilmDitambahkan(uint256 indexed id, string judul, string sutradara, uint256 durasiMenit, string sinopsis, string genreStr, address indexed pembuat)",
  "event FilmDiubah(uint256 indexed id, string judul, string sutradara, uint256 durasiMenit, string sinopsis, string genreStr)",
  "event FilmDiperbarui(uint256 indexed id, string sinopsisBaru)",
  "event KepemilikanDipindah(uint256 indexed id, address indexed pemilikLama, address indexed pemilikBaru)",
  "event FilmDihapus(uint256 indexed id, address indexed pembuat)",
  "event StatusBerubah(uint256 indexed id, string statusBaru, address indexed pelaku)",
  "event DokumenDitautkan(uint256 indexed id, string cid, address indexed pelaku)",
];

const NAMA_EVENT = [
  "FilmDitambahkan",
  "FilmDiubah",
  "FilmDiperbarui",
  "KepemilikanDipindah",
  "FilmDihapus",
  "StatusBerubah",
  "DokumenDitautkan",
];

// ===== Praktikum 14 — IPFS =====
// Gateway publik: link dibuka lewat https agar bisa diklik semua orang (ipfs:// butuh browser khusus).
// File harus diunggah sebagai PUBLIC di Pinata supaya bisa dibuka lewat gateway publik.
const GATEWAY_UTAMA = "https://ipfs.io/ipfs/";
const GATEWAY_KEDUA = "https://gateway.pinata.cloud/ipfs/";
// CIDv0 (Qm... 46 karakter) atau CIDv1 base32 (bafy..., huruf kecil a-z & 2-7).
const POLA_CID = /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{50,})$/;
const cidValid = (cid) => POLA_CID.test(String(cid || ""));

// Urutan harus sama dengan enum StatusFilm di Hipelem.sol
const STATUS_LABEL = ["Belum Tayang", "Segera Tayang", "Sedang Tayang"];
const BADGE_STATUS = ["badge-panen", "badge-diproses", "badge-dikirim"];

const provider = new ethers.BrowserProvider(window.ethereum);
let konfig = null; // entri JARINGAN untuk jaringan MetaMask saat ini
let kontrak = null; // contract (baca saja); null bila jaringan tidak didukung / alamat belum diisi

const blokAwal = () => konfig?.blokAwal ?? 0;

// Tentukan jaringan + contract dari Chain ID MetaMask, lalu tampilkan infonya di kartu Informasi Kontrak.
async function siapkanJaringan() {
  const net = await provider.getNetwork();
  konfig = JARINGAN[Number(net.chainId)] || null;
  kontrak = konfig && ethers.isAddress(konfig.alamat) ? new ethers.Contract(konfig.alamat, abi, provider) : null;

  const elJaringan = document.getElementById("jaringan");
  const elKontrakInfo = document.getElementById("kontrakInfo");
  if (elJaringan) elJaringan.textContent = konfig ? `${konfig.nama} (Chain ID ${net.chainId})` : `Tidak didukung (Chain ID ${net.chainId})`;
  if (elKontrakInfo) {
    elKontrakInfo.textContent = "";
    if (kontrak) {
      if (konfig.explorer) {
        const a = document.createElement("a");
        a.href = `${konfig.explorer}/address/${konfig.alamat}`;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = konfig.alamat;
        elKontrakInfo.append(a);
      } else {
        elKontrakInfo.textContent = konfig.alamat;
      }
    } else {
      elKontrakInfo.textContent = "-";
    }
  }
}

function setStatusTx(el, tahap, pesan, hash) {
  if (!el) return;
  el.className = "tx tx-" + tahap;
  el.textContent = pesan;
  // Di jaringan publik, hash transaksi dibuat jadi link ke Etherscan.
  if (hash && konfig?.explorer) {
    const a = document.createElement("a");
    a.href = `${konfig.explorer}/tx/${hash}`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "Lihat di Etherscan";
    el.append(" · ", a);
  }
}

function escapeHtml(teks) {
  return String(teks ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function singkatHash(hash) {
  const h = String(hash || "");
  return h.length > 10 ? h.slice(0, 6) + "…" + h.slice(-4) : h;
}

function singkatAlamat(a) {
  const s = String(a || "");
  return s.length > 12 ? s.slice(0, 6) + "…" + s.slice(-4) : s;
}

// CID dibaca dari blockchain (bisa diisi siapa saja yang jadi pemilik film), jadi hanya
// CID berformat valid yang dijadikan link; selain itu tampil sebagai teks biasa.
function htmlLinkDokumen(cid) {
  if (!cidValid(cid)) {
    return `<span>${escapeHtml(cid)} (format CID tidak valid — tidak dijadikan link)</span>`;
  }
  const c = encodeURIComponent(cid);
  return (
    `<a href="${GATEWAY_UTAMA}${c}" target="_blank" rel="noopener noreferrer">Buka Dokumen (IPFS)</a>` +
    ` · <a href="${GATEWAY_KEDUA}${c}" target="_blank" rel="noopener noreferrer">Gateway Pinata</a>`
  );
}

function formatWaktuBlok(timestampDetik) {
  const fmt = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const bagian = {};
  for (const p of fmt.formatToParts(new Date(Number(timestampDetik) * 1000))) {
    if (p.type !== "literal") bagian[p.type] = p.value;
  }
  return `${bagian.day} ${bagian.month} ${bagian.year}, ${bagian.hour}:${bagian.minute} WIB`;
}

// Ambil alasan revert dari kontrak kalau ada (mis. "Akses ditolak")
function pesanError(e, cadangan) {
  if (e.code === 4001 || e.code === "ACTION_REJECTED") return "Transaksi dibatalkan pengguna.";
  const alasan = e.reason || e.revert?.args?.[0] || e.info?.error?.message || e.shortMessage;
  return alasan ? `${cadangan} (${alasan})` : cadangan;
}

// ===== Pemeriksaan: jaringan didukung + kontrak benar-benar ada di alamat itu =====
// Penyebab utama "film sudah ditambah tapi tidak muncul": kalau tidak ada kontrak di alamat tsb
// (mis. node Hardhat di-restart), transaksi tetap "sukses" tapi tidak menyimpan apa pun.
async function periksaKontrak() {
  await siap.catch(() => {}); // tunggu penentuan jaringan selesai sebelum memeriksa
  if (!konfig) {
    const net = await provider.getNetwork();
    return `Jaringan tidak didukung (Chain ID ${net.chainId}). Pindah ke Sepolia (11155111) atau Hardhat Local (31337) di MetaMask.`;
  }
  if (!kontrak) {
    return `Alamat contract untuk ${konfig.nama} belum diisi di app.js (JARINGAN → alamat). Isi dengan alamat hasil deploy.`;
  }
  const kode = await provider.getCode(konfig.alamat);
  if (kode === "0x") {
    return konfig.explorer
      ? `Tidak ada contract di alamat ${konfig.alamat} pada ${konfig.nama}. Periksa alamat di app.js; bila baru saja deploy, tunggu beberapa detik lalu refresh.`
      : "Tidak ada kontrak di alamat " + konfig.alamat +
          ". Kemungkinan node Hardhat di-restart atau deploy dilakukan di jaringan lain. " +
          "Jalankan ulang: npx hardhat run scripts/deploy.js --network localhost, lalu ganti alamat di JARINGAN[31337] app.js.";
  }
  return null;
}

async function dapatkanKontrakTulis(elStatus) {
  const masalah = await periksaKontrak();
  if (masalah) {
    setStatusTx(elStatus, "gagal", masalah);
    return null;
  }
  const signer = await provider.getSigner();
  return kontrak.connect(signer);
}

// ===== Connect Wallet =====
async function hubungkanWallet() {
  try {
    const akun = await provider.send("eth_requestAccounts", []);
    const alamat = akun[0];
    document.getElementById("address").innerText = alamat;
    const saldo = await provider.getBalance(alamat);
    document.getElementById("saldo").innerText =
      Number(ethers.formatEther(saldo)).toFixed(4) + " ETH";
  } catch (e) {
    document.getElementById("address").innerText = "Gagal connect — cek MetaMask.";
    console.error(e);
  }
}
document.getElementById("btnConnect").onclick = hubungkanWallet;

// ===== Isi Pilihan ID Film (Status/Transfer/Dokumen/Feed) =====
function isiPilihan(films) {
  const pilihan = ["pilihStatusBatch", "pilihTransferBatch", "pilihDokumenBatch"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const pilihFeed = document.getElementById("pilihFeedBatch");
  const dokumenSebelumnya = document.getElementById("pilihDokumenBatch")?.value;

  for (const sel of pilihan) sel.innerHTML = "";
  if (pilihFeed) pilihFeed.innerHTML = '<option value="">Semua batch</option>';

  for (const f of films) {
    const id = String(f.id);
    const label = `Batch #${id} — ${f.judul}`;
    for (const sel of [...pilihan, pilihFeed]) {
      if (!sel) continue;
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = label;
      sel.appendChild(opt);
    }
  }
  // pertahankan film yang sedang dipilih di kartu Dokumen
  const selDok = document.getElementById("pilihDokumenBatch");
  if (selDok && dokumenSebelumnya) selDok.value = dokumenSebelumnya;
}

// ===== Baca & Refresh Dashboard =====
async function muatDashboard() {
  if (elDaftar) elDaftar.innerText = "Memuat...";
  try {
    const masalah = await periksaKontrak();
    if (masalah) {
      if (elJumlah) elJumlah.innerText = "-";
      if (elDaftar) elDaftar.innerText = masalah;
      return;
    }

    const semua = await kontrak.ambilSemuaFilmDetail();
    const aktif = Array.from(semua).filter((f) => f.ada);
    if (elJumlah) elJumlah.innerText = String(aktif.length);
    isiPilihan(aktif);

    if (aktif.length === 0) {
      if (elDaftar) elDaftar.innerText = "Belum ada film yang terdaftar.";
      return;
    }

    // CID dokumen tiap film dibaca dari contract (bukan hardcode)
    const daftarCid = await Promise.all(aktif.map((f) => kontrak.dokumenFilm(f.id)));

    elDaftar.innerHTML = aktif
      .map(
        (f, i) =>
          `<div class="kartu">` +
          `<strong>Batch #${f.id} — ${escapeHtml(f.judul)}</strong> ` +
          `<span class="badge ${BADGE_STATUS[Math.max(0, STATUS_LABEL.indexOf(f.statusStr))]}">${escapeHtml(f.statusStr)}</span> ` +
          `<span class="badge badge-diproses">${escapeHtml(f.genreStr)}</span>` +
          `<div>Sutradara: ${escapeHtml(f.sutradara)} · ${f.durasiMenit} menit</div>` +
          `<div>${escapeHtml(f.sinopsis)}</div>` +
          `<div>Pemilik: ${escapeHtml(singkatAlamat(f.pembuat))}</div>` +
          `<div>Dokumen: ${daftarCid[i] ? htmlLinkDokumen(daftarCid[i]) : "belum ada"}</div>` +
          `</div>`
      )
      .join("");
  } catch (e) {
    if (elDaftar) elDaftar.innerText = "Gagal membaca: " + (e.shortMessage || e.message);
    console.error(e);
  }
}
document.getElementById("btnRefresh").onclick = muatDashboard;

// ===== Tambah Data Film =====
async function kirimTambahFilm() {
  const judul = document.getElementById("judulFilm").value.trim();
  const sutradara = document.getElementById("sutradaraFilm").value.trim();
  const durasi = Number(document.getElementById("durasiMenit").value);
  const sinopsis = document.getElementById("sinopsisFilm").value.trim();
  const genre = Number(document.getElementById("genreFilm").value);

  if (!judul || !sutradara || !durasi || durasi <= 0 || !sinopsis) {
    setStatusTx(elTambah, "gagal", "Lengkapi judul, sutradara, durasi (> 0), dan sinopsis dulu.");
    return;
  }

  try {
    const kontrakTulis = await dapatkanKontrakTulis(elTambah);
    if (!kontrakTulis) return;

    setStatusTx(elTambah, "signing", "Menunggu tanda tangan di MetaMask...");
    const tx = await kontrakTulis.tambahFilm(judul, sutradara, durasi, sinopsis, genre);
    setStatusTx(elTambah, "pending", "Transaksi dikirim, menunggu konfirmasi...");
    const receipt = await tx.wait();

    if (receipt.status === 1) {
      setStatusTx(elTambah, "confirmed", "Berhasil! Film ditambahkan. Hash: " + tx.hash, tx.hash);
      await muatDashboard();
    } else {
      setStatusTx(elTambah, "gagal", "Gagal (revert).");
    }
  } catch (e) {
    setStatusTx(elTambah, "gagal", pesanError(e, "Gagal mengirim: cek jaringan, saldo, dan alamat kontrak"));
    console.error(e);
  }
}
document.getElementById("btnTambah").onclick = kirimTambahFilm;

// ===== Update Data Film (perbaruiFilm) =====
async function kirimUpdateFilm() {
  const id = Number(document.getElementById("idUpdateFilm").value);
  const judul = document.getElementById("updateJudul").value.trim();
  const sutradara = document.getElementById("updateSutradara").value.trim();
  const durasi = Number(document.getElementById("updateDurasi").value);
  const sinopsis = document.getElementById("updateSinopsis").value.trim();
  const genre = Number(document.getElementById("updateGenre").value);

  if (!id || id <= 0 || !judul || !sutradara || !durasi || durasi <= 0 || !sinopsis) {
    setStatusTx(elUpdate, "gagal", "Isi ID film (> 0) dan seluruh data pembaruan film dengan benar.");
    return;
  }

  try {
    const kontrakTulis = await dapatkanKontrakTulis(elUpdate);
    if (!kontrakTulis) return;

    setStatusTx(elUpdate, "signing", "Menunggu tanda tangan di MetaMask...");
    const tx = await kontrakTulis.perbaruiFilm(id, judul, sutradara, durasi, sinopsis, genre);
    setStatusTx(elUpdate, "pending", "Transaksi update dikirim, menunggu konfirmasi...");
    const receipt = await tx.wait();

    if (receipt.status === 1) {
      setStatusTx(elUpdate, "confirmed", "Berhasil! Data film diupdate. Hash: " + tx.hash, tx.hash);
      await muatDashboard();
    } else {
      setStatusTx(elUpdate, "gagal", "Gagal (revert) — cek ID film atau hak akses.");
    }
  } catch (e) {
    setStatusTx(elUpdate, "gagal", pesanError(e, "Gagal update: cek ID film, hak akses, dan saldo"));
    console.error(e);
  }
}
document.getElementById("btnUpdate").onclick = kirimUpdateFilm;

// ===== Ubah Status Film (ubahStatusFilm) =====
async function kirimStatusFilm() {
  const id = Number(document.getElementById("pilihStatusBatch").value);
  const statusVal = Number(document.getElementById("statusFilm").value);

  if (!id || id <= 0) {
    setStatusTx(elStatusTx, "gagal", "Pilih batch film terlebih dahulu.");
    return;
  }

  try {
    const kontrakTulis = await dapatkanKontrakTulis(elStatusTx);
    if (!kontrakTulis) return;

    // Validasi sebelum pop-up MetaMask: status hanya boleh maju satu tahap (aturan di Hipelem.sol)
    const semua = await kontrak.ambilSemuaFilmDetail();
    const film = Array.from(semua).find((f) => Number(f.id) === id && f.ada);
    if (!film) {
      setStatusTx(elStatusTx, "gagal", "Film tidak ditemukan atau sudah dihapus.");
      return;
    }
    const saatIni = STATUS_LABEL.indexOf(film.statusStr);
    if (statusVal === saatIni) {
      setStatusTx(elStatusTx, "gagal", `Status film sudah "${STATUS_LABEL[saatIni]}".`);
      return;
    }
    if (statusVal !== saatIni + 1) {
      const berikut = STATUS_LABEL[saatIni + 1];
      setStatusTx(
        elStatusTx,
        "gagal",
        berikut
          ? `Status harus berurutan: dari "${STATUS_LABEL[saatIni]}" hanya boleh ke "${berikut}".`
          : `"${STATUS_LABEL[saatIni]}" adalah status akhir dan tidak bisa diubah lagi.`
      );
      return;
    }

    setStatusTx(elStatusTx, "signing", "Menunggu tanda tangan di MetaMask...");
    const tx = await kontrakTulis.ubahStatusFilm(id, statusVal);
    setStatusTx(elStatusTx, "pending", "Transaksi status film dikirim, menunggu konfirmasi...");
    const receipt = await tx.wait();

    if (receipt.status === 1) {
      setStatusTx(
        elStatusTx,
        "confirmed",
        `Berhasil! Batch #${id} menjadi "${STATUS_LABEL[statusVal]}". Hash: ` + tx.hash,
        tx.hash
      );
      await muatDashboard();
    } else {
      setStatusTx(elStatusTx, "gagal", "Gagal (revert) — cek aturan di contract.");
    }
  } catch (e) {
    setStatusTx(elStatusTx, "gagal", pesanError(e, "Gagal mengubah status: cek hak akses, jaringan, dan saldo"));
    console.error(e);
  }
}
document.getElementById("btnStatus").onclick = kirimStatusFilm;

// ===== Transfer Kepemilikan (transferKepemilikanFilm) =====
async function kirimTransfer() {
  const id = document.getElementById("pilihTransferBatch").value;
  const penerima = document.getElementById("penerimaBaru").value.trim();

  if (!id || !penerima) {
    setStatusTx(elTransfer, "gagal", "Pilih batch dan isi alamat dompet penerima dulu.");
    return;
  }
  if (!ethers.isAddress(penerima) || penerima === ethers.ZeroAddress) {
    setStatusTx(elTransfer, "gagal", "Alamat dompet penerima tidak valid atau tidak boleh 0x0000...");
    return;
  }

  try {
    const kontrakTulis = await dapatkanKontrakTulis(elTransfer);
    if (!kontrakTulis) return;

    setStatusTx(elTransfer, "signing", "Menunggu tanda tangan di MetaMask...");
    const tx = await kontrakTulis.transferKepemilikanFilm(Number(id), penerima);
    setStatusTx(elTransfer, "pending", "Transaksi transfer dikirim, menunggu konfirmasi...");
    const receipt = await tx.wait();

    if (receipt.status === 1) {
      setStatusTx(elTransfer, "confirmed", "Berhasil! Kepemilikan berhasil ditransfer. Hash: " + tx.hash, tx.hash);
      await muatDashboard();
    } else {
      setStatusTx(elTransfer, "gagal", "Gagal (revert) — cek aturan di contract.");
    }
  } catch (e) {
    setStatusTx(elTransfer, "gagal", pesanError(e, "Gagal transfer: cek hak akses, jaringan, dan saldo"));
    console.error(e);
  }
}
document.getElementById("btnTransfer").onclick = kirimTransfer;

// ===== Praktikum 14 — Dokumen IPFS: simpan CID on-chain =====
async function kirimDokumen() {
  const id = document.getElementById("pilihDokumenBatch").value;
  const cid = document.getElementById("inputCid").value.trim();

  if (!id || !cid) {
    setStatusTx(elSimpanDokumen, "gagal", "Pilih film dan isi CID dulu.");
    return;
  }
  if (!cidValid(cid)) {
    setStatusTx(
      elSimpanDokumen,
      "gagal",
      "Format CID tidak valid. Salin CID dari Pinata (diawali Qm... atau bafy...), bukan seluruh URL."
    );
    return;
  }

  try {
    // Menulis HARUS lewat signer (dapatkanKontrakTulis), bukan contract provider yang hanya bisa membaca.
    const kontrakTulis = await dapatkanKontrakTulis(elSimpanDokumen);
    if (!kontrakTulis) return;

    setStatusTx(elSimpanDokumen, "signing", "Menunggu tanda tangan di MetaMask...");
    const tx = await kontrakTulis.simpanDokumen(Number(id), cid);
    setStatusTx(elSimpanDokumen, "pending", "Transaksi dikirim, menunggu konfirmasi...");
    const receipt = await tx.wait();

    if (receipt.status === 1) {
      setStatusTx(elSimpanDokumen, "confirmed", "Berhasil! CID tersimpan on-chain. Hash: " + tx.hash, tx.hash);
      document.getElementById("inputCid").value = "";
      await muatDashboard();
      await muatDokumen(id);
    } else {
      setStatusTx(elSimpanDokumen, "gagal", "Gagal (revert) — cek aturan di contract.");
    }
  } catch (e) {
    setStatusTx(elSimpanDokumen, "gagal", pesanError(e, "Gagal menyimpan CID: hanya pemilik film yang boleh"));
    console.error(e);
  }
}
document.getElementById("btnSimpanDokumen").onclick = kirimDokumen;

// ===== Praktikum 14 — Dokumen IPFS: tampilkan dari CID on-chain =====
// CID kosong ("") berarti film ini belum punya dokumen — itu kondisi normal, bukan error.
async function muatDokumen(idFilm) {
  if (!elDokumen) return;
  if (!idFilm) {
    elDokumen.innerHTML = "<p>Belum ada film yang dipilih.</p>";
    return;
  }
  try {
    const masalah = await periksaKontrak();
    if (masalah) {
      elDokumen.innerText = masalah;
      return;
    }
    const cid = await kontrak.dokumenFilm(Number(idFilm));
    if (!cid) {
      elDokumen.innerHTML = "<p>Belum ada dokumen untuk film ini.</p>";
      return;
    }

    // Jejak versi: semua CID yang pernah ditautkan ke film ini (dari event DokumenDitautkan).
    const jejak = await kontrak.queryFilter(kontrak.filters.DokumenDitautkan(Number(idFilm)), blokAwal(), "latest");
    const riwayat = jejak
      .map((e, i) => ({ versi: i + 1, cid: e.args.cid }))
      .reverse()
      .map(
        (v, i) =>
          `<li>Versi ${v.versi}${i === 0 ? " (terbaru)" : ""}: ${escapeHtml(v.cid)}</li>`
      )
      .join("");

    elDokumen.innerHTML =
      `<p><strong>Dokumen terbaru:</strong> ${htmlLinkDokumen(cid)}</p>` +
      `<p>CID on-chain: <code>${escapeHtml(cid)}</code></p>` +
      (jejak.length > 1 ? `<p>Jejak versi:</p><ul>${riwayat}</ul>` : "");
  } catch (e) {
    elDokumen.innerText = "Gagal membaca CID: " + (e.shortMessage || e.message);
    console.error(e);
  }
}
document.getElementById("btnMuatDokumen").onclick = () =>
  muatDokumen(document.getElementById("pilihDokumenBatch").value);
document.getElementById("pilihDokumenBatch").addEventListener("change", (e) => muatDokumen(e.target.value));

// ===== Live Feed Event =====
const LABEL_EVENT = {
  FilmDitambahkan: "Film Ditambahkan",
  FilmDiubah: "Data Film Diubah",
  FilmDiperbarui: "Sinopsis Diperbarui",
  KepemilikanDipindah: "Kepemilikan Dipindah",
  FilmDihapus: "Film Dihapus",
  StatusBerubah: "Status Berubah",
  DokumenDitautkan: "Dokumen Ditautkan",
};

let listenerAktif = false;
let idFilterAktif = "";

// Peta id -> data film, supaya item feed bisa menampilkan judul & sutradara.
async function petaFilm() {
  try {
    const semua = await kontrak.ambilSemuaFilmDetail();
    return new Map(Array.from(semua).map((f) => [Number(f.id), f]));
  } catch (_) {
    return new Map();
  }
}

// Satu item feed = judul + 3 baris meta (+ baris CID untuk DokumenDitautkan).
// args = argumen event berurutan sesuai ABI.
async function buatItemFeed(namaEvent, args, log, peta) {
  let waktu = "-";
  try {
    if (log?.blockNumber != null) {
      const blok = await provider.getBlock(log.blockNumber);
      waktu = formatWaktuBlok(blok.timestamp);
    }
  } catch (_) {}
  const blokStr = log?.blockNumber != null ? "#" + log.blockNumber : "-";
  const txStr = log?.transactionHash
    ? konfig?.explorer
      ? `<a href="${konfig.explorer}/tx/${escapeHtml(log.transactionHash)}" target="_blank" rel="noopener noreferrer">${singkatHash(log.transactionHash)}</a>`
      : singkatHash(log.transactionHash)
    : "-";
  const idFilm = args?.[0] != null ? Number(args[0]) : null;
  const film = peta?.get(idFilm);
  const infoFilm = film ? `${escapeHtml(film.judul)} · ${escapeHtml(film.sutradara)}` : "-";

  let detail = "";
  let barisCid = "";
  if (namaEvent === "StatusBerubah") {
    detail = `Status baru: ${escapeHtml(args[1])} · Pelaku: ${singkatAlamat(args[2])}`;
  } else if (namaEvent === "DokumenDitautkan") {
    detail = `Pelaku: ${singkatAlamat(args[2])}`;
    barisCid = `CID: ${escapeHtml(args[1])} · ${htmlLinkDokumen(args[1])}`;
  } else if (namaEvent === "KepemilikanDipindah") {
    detail = `Dari ${singkatAlamat(args[1])} ke ${singkatAlamat(args[2])}`;
  } else if (namaEvent === "FilmDitambahkan") {
    detail = `Pembuat: ${singkatAlamat(args[6])}`;
  } else if (namaEvent === "FilmDihapus") {
    detail = `Pelaku: ${singkatAlamat(args[1])}`;
  }

  return `<div class="item">` +
    `<div class="feed-judul"><span>Batch #${idFilm ?? "-"} — ${escapeHtml(LABEL_EVENT[namaEvent] || namaEvent)}</span></div>` +
    `<div class="feed-meta">${infoFilm}</div>` +
    `<div class="feed-meta">${waktu} · Blok ${blokStr} · tx ${txStr}</div>` +
    `<div class="feed-meta">${detail ? detail + " · " : ""}Event: ${escapeHtml(namaEvent)}</div>` +
    (barisCid ? `<div class="feed-meta">${barisCid}</div>` : "") +
    `</div>`;
}

// Listener ethers v6: argumen terakhir adalah ContractEventPayload
async function handlerEvent(...allArgs) {
  const payload = allArgs[allArgs.length - 1];
  const args = allArgs.slice(0, -1);
  const namaEvent = payload?.eventName || payload?.fragment?.name || "Event";
  const idFilm = args[0] != null ? Number(args[0]) : null;

  if (idFilterAktif && idFilm !== null && idFilm !== Number(idFilterAktif)) return;

  const html = await buatItemFeed(namaEvent, args, payload?.log, await petaFilm());
  if (elFeed) {
    if (elFeed.firstElementChild === null) elFeed.innerHTML = ""; // buang teks "Belum ada event."
    elFeed.insertAdjacentHTML("afterbegin", html);
  }
  // CID baru / status baru langsung terlihat di kartu tanpa refresh manual
  if (namaEvent === "DokumenDitautkan") {
    const dipilih = document.getElementById("pilihDokumenBatch")?.value;
    if (dipilih && Number(dipilih) === idFilm) muatDokumen(dipilih);
  }
}

function pasangListener() {
  if (!kontrak || listenerAktif) return;
  for (const namaEv of NAMA_EVENT) kontrak.on(namaEv, handlerEvent);
  listenerAktif = true;
}

window.addEventListener("beforeunload", () => {
  if (!kontrak) return;
  for (const namaEv of NAMA_EVENT) kontrak.off(namaEv, handlerEvent);
});

async function muatFeed(idFilter = "") {
  if (!elFeed) return;
  idFilterAktif = idFilter;
  try {
    const masalah = await periksaKontrak();
    if (masalah) {
      elFeed.innerText = masalah;
      return;
    }

    const semuaLogs = [];
    for (const namaEv of NAMA_EVENT) {
      const logs = await kontrak.queryFilter(namaEv, blokAwal(), "latest");
      for (const ev of logs) semuaLogs.push(ev);
    }

    semuaLogs.sort((a, b) =>
      a.blockNumber !== b.blockNumber ? a.blockNumber - b.blockNumber : a.index - b.index
    );

    const tersaring = idFilter
      ? semuaLogs.filter((ev) => Number(ev.args[0]) === Number(idFilter))
      : semuaLogs;

    const peta = await petaFilm();
    elFeed.innerHTML = "";
    for (const ev of tersaring) {
      const html = await buatItemFeed(ev.eventName, Array.from(ev.args), ev, peta);
      elFeed.insertAdjacentHTML("afterbegin", html); // terbaru di atas
    }
    if (tersaring.length === 0) elFeed.innerText = "Belum ada event.";

    pasangListener();
  } catch (e) {
    elFeed.innerText = "Gagal memuat feed: " + (e.shortMessage || e.message);
    console.error(e);
  }
}

document.getElementById("btnFilterFeed").onclick = () => {
  const val = document.getElementById("pilihFeedBatch")?.value || "";
  muatFeed(val);
};

// Kalau pindah akun/jaringan di MetaMask, muat ulang halaman
if (window.ethereum) {
  window.ethereum.on?.("chainChanged", () => window.location.reload());
  window.ethereum.on?.("accountsChanged", () => window.location.reload());
}

// Inisialisasi awal: tentukan jaringan/contract dulu, baru muat dashboard dan feed
const siap = siapkanJaringan();
siap
  .then(() => {
    muatDashboard();
    muatFeed();
  })
  .catch((e) => {
    if (elDaftar) elDaftar.textContent = "Gagal terhubung ke MetaMask: " + (e.shortMessage || e.message);
    console.error(e);
  });