// test/Audit13.test.ts — Audit akses & keamanan Hipelem (Praktikum 13)
// Jalankan: npx hardhat test test/Audit13.test.ts
// Akun: pemilik = akun yang memanggil tambahFilm (pembuat film #1); bukanPemilik = akun lain.
// Semua string revert di bawah disalin PERSIS dari contracts/Hipelem.sol.
import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

const REVERT_BUKAN_PEMBUAT = "Error: Akses ditolak! Hanya pembuat film yang dapat mengubah data.";
const REVERT_ID_TIDAK_ADA = "Error: ID film tidak ditemukan.";
const REVERT_SUDAH_DIHAPUS = "Error: Film tidak ditemukan atau sudah dihapus.";

describe("Audit 13 - Hipelem", function () {
  let kontrak: any, pemilik: any, bukanPemilik: any;

  beforeEach(async function () {
    [pemilik, bukanPemilik] = await ethers.getSigners();
    kontrak = await ethers.deployContract("Hipelem");
    // Setup: pemilik mendaftarkan film #1 (status awal Belum Tayang).
    await kontrak.connect(pemilik).tambahFilm("Laskar Pelangi", "Riri Riza", 124, "Kisah anak Belitung", 2);
  });

  const statusFilm1 = async () => (await kontrak.ambilSemuaFilmDetail())[0].statusStr as string;

  // ===== Tahap 2: bukan-pihak harus revert (5 fungsi yang punya pengaman) =====
  describe("Uji akses: bukan-pemilik DITOLAK", function () {
    it("ubahStatusFilm", async function () {
      await expect(kontrak.connect(bukanPemilik).ubahStatusFilm(1, 1)).to.be.revertedWith(REVERT_BUKAN_PEMBUAT);
    });
    it("perbaruiFilm", async function () {
      await expect(
        kontrak.connect(bukanPemilik).perbaruiFilm(1, "X", "Y", 10, "Z", 0)
      ).to.be.revertedWith(REVERT_BUKAN_PEMBUAT);
    });
    it("perbaruiSinopsisFilm", async function () {
      await expect(kontrak.connect(bukanPemilik).perbaruiSinopsisFilm(1, "baru")).to.be.revertedWith(
        REVERT_BUKAN_PEMBUAT
      );
    });
    it("transferKepemilikanFilm", async function () {
      await expect(
        kontrak.connect(bukanPemilik).transferKepemilikanFilm(1, bukanPemilik.address)
      ).to.be.revertedWith(REVERT_BUKAN_PEMBUAT);
    });
    it("hapusFilm", async function () {
      await expect(kontrak.connect(bukanPemilik).hapusFilm(1)).to.be.revertedWith(REVERT_BUKAN_PEMBUAT);
    });
    it("ID yang tidak ada ditolak (ID 99)", async function () {
      await expect(kontrak.connect(pemilik).ubahStatusFilm(99, 1)).to.be.revertedWith(REVERT_ID_TIDAK_ADA);
    });
    it("film yang sudah dihapus tidak bisa diubah lagi", async function () {
      await kontrak.connect(pemilik).hapusFilm(1);
      await expect(kontrak.connect(pemilik).ubahStatusFilm(1, 1)).to.be.revertedWith(REVERT_SUDAH_DIHAPUS);
    });
  });

  // ===== Jalur yang BOLEH (pembanding) =====
  describe("Pemilik BOLEH", function () {
    it("status awal film baru = Belum Tayang", async function () {
      expect(await statusFilm1()).to.equal("Belum Tayang");
    });
    it("ubahStatusFilm Belum Tayang -> Segera Tayang", async function () {
      await kontrak.connect(pemilik).ubahStatusFilm(1, 1);
      expect(await statusFilm1()).to.equal("Segera Tayang");
    });
    it("transferKepemilikanFilm: pemilik baru mengambil alih, pemilik lama kehilangan akses", async function () {
      await kontrak.connect(pemilik).transferKepemilikanFilm(1, bukanPemilik.address);
      await expect(kontrak.connect(pemilik).ubahStatusFilm(1, 1)).to.be.revertedWith(REVERT_BUKAN_PEMBUAT);
      await kontrak.connect(bukanPemilik).ubahStatusFilm(1, 1);
      expect(await statusFilm1()).to.equal("Segera Tayang");
    });
  });

  // ===== Validasi input tambahFilm (pengaman yang SUDAH ada -> bukan temuan) =====
  describe("tambahFilm terbuka untuk siapa saja, TAPI input divalidasi", function () {
    it("judul kosong ditolak", async function () {
      await expect(kontrak.connect(bukanPemilik).tambahFilm("", "S", 10, "Sin", 0)).to.be.revertedWith(
        "Error: Judul film wajib diisi."
      );
    });
    it("sutradara kosong ditolak", async function () {
      await expect(kontrak.connect(bukanPemilik).tambahFilm("J", "", 10, "Sin", 0)).to.be.revertedWith(
        "Error: Sutradara wajib diisi."
      );
    });
    it("durasi 0 ditolak", async function () {
      await expect(kontrak.connect(bukanPemilik).tambahFilm("J", "S", 0, "Sin", 0)).to.be.revertedWith(
        "Error: Durasi film harus lebih dari 0 menit."
      );
    });
    it("sinopsis kosong ditolak", async function () {
      await expect(kontrak.connect(bukanPemilik).tambahFilm("J", "S", 10, "", 0)).to.be.revertedWith(
        "Error: Sinopsis wajib diisi."
      );
    });
    it("genre di luar enum (8) ditolak oleh ABI decoder", async function () {
      await expect(kontrak.connect(bukanPemilik).tambahFilm("J", "S", 10, "Sin", 8)).to.be.revert(ethers);
    });
  });

  // ===== Temuan F1: urutan status (DIPERBAIKI) =====
  describe("F1 - urutan status (setelah perbaikan)", function () {
    it("Belum Tayang -> Sedang Tayang (melompat) DITOLAK", async function () {
      await expect(kontrak.connect(pemilik).ubahStatusFilm(1, 2)).to.be.revertedWith(
        "Error: Status harus berurutan."
      );
    });
    it("urutan penuh Belum -> Segera -> Sedang diterima", async function () {
      await kontrak.connect(pemilik).ubahStatusFilm(1, 1);
      await kontrak.connect(pemilik).ubahStatusFilm(1, 2);
      expect(await statusFilm1()).to.equal("Sedang Tayang");
    });
    it("Sedang Tayang adalah status akhir: mundur ke Belum Tayang DITOLAK", async function () {
      await kontrak.connect(pemilik).ubahStatusFilm(1, 1);
      await kontrak.connect(pemilik).ubahStatusFilm(1, 2);
      await expect(kontrak.connect(pemilik).ubahStatusFilm(1, 0)).to.be.revertedWith(
        "Error: Status harus berurutan."
      );
    });
    it("status yang sama ditolak", async function () {
      await expect(kontrak.connect(pemilik).ubahStatusFilm(1, 0)).to.be.revertedWith(
        "Error: Status film sudah sama."
      );
    });
  });

  // ===== Temuan F2 & F3 (DITUNDA -> test hijau = lubang masih ada) =====
  describe("TEMUAN yang ditunda (hijau = temuan terbukti)", function () {
    it("F2: transfer ke alamat salah langsung final (tanpa konfirmasi penerima)", async function () {
      const alamatSalah = ethers.Wallet.createRandom().address; // alamat yang tidak dimiliki siapa pun
      await kontrak.connect(pemilik).transferKepemilikanFilm(1, alamatSalah);
      await expect(kontrak.connect(pemilik).ubahStatusFilm(1, 1)).to.be.revertedWith(REVERT_BUKAN_PEMBUAT);
    });
    it("F2: film bisa dikirim ke alamat contract sendiri -> terkunci selamanya", async function () {
      await kontrak.connect(pemilik).transferKepemilikanFilm(1, await kontrak.getAddress());
      await expect(kontrak.connect(pemilik).hapusFilm(1)).to.be.revertedWith(REVERT_BUKAN_PEMBUAT);
    });
    it("F3: tidak ada batas panjang teks (judul 5000 karakter diterima)", async function () {
      await kontrak.connect(bukanPemilik).tambahFilm("A".repeat(5000), "S", 10, "Sin", 0);
      expect(Number(await kontrak.totalFilm())).to.equal(2);
    });
  });
});
