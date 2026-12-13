// test/Dokumen14.test.ts — Praktikum 14: penyimpanan CID IPFS di Hipelem
// Jalankan: npx hardhat test test/Dokumen14.test.ts
// CID di bawah hanyalah CONTOH berformat valid (bukan dokumen kelompok).
import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

const CID_V1 = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
const CID_V0 = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";

describe("Praktikum 14 - Dokumen IPFS (simpanDokumen / dokumenFilm)", function () {
  let kontrak: any, pemilik: any, bukanPemilik: any;

  beforeEach(async function () {
    [pemilik, bukanPemilik] = await ethers.getSigners();
    kontrak = await ethers.deployContract("Hipelem");
    await kontrak.connect(pemilik).tambahFilm("Laskar Pelangi", "Riri Riza", 124, "Kisah anak Belitung", 2);
  });

  it("film baru belum punya dokumen (CID kosong)", async function () {
    expect(await kontrak.dokumenFilm(1)).to.equal("");
  });

  it("pemilik BOLEH menyimpan CID; tersimpan on-chain dan memancarkan DokumenDitautkan", async function () {
    await expect(kontrak.connect(pemilik).simpanDokumen(1, CID_V1))
      .to.emit(kontrak, "DokumenDitautkan")
      .withArgs(1n, CID_V1, pemilik.address);
    expect(await kontrak.dokumenFilm(1)).to.equal(CID_V1);
  });

  it("bukan-pemilik DITOLAK (revert, CID tidak berubah)", async function () {
    await expect(kontrak.connect(bukanPemilik).simpanDokumen(1, CID_V1)).to.be.revertedWith(
      "Error: Akses ditolak! Hanya pembuat film yang dapat mengubah data."
    );
    expect(await kontrak.dokumenFilm(1)).to.equal("");
  });

  it("ID film yang belum ada DITOLAK", async function () {
    await expect(kontrak.connect(pemilik).simpanDokumen(99, CID_V1)).to.be.revertedWith(
      "Error: ID film tidak ditemukan."
    );
  });

  it("CID kosong DITOLAK", async function () {
    await expect(kontrak.connect(pemilik).simpanDokumen(1, "")).to.be.revertedWith(
      "Error: CID dokumen tidak boleh kosong."
    );
  });

  it("CID terlalu panjang (> 100 byte) DITOLAK", async function () {
    await expect(kontrak.connect(pemilik).simpanDokumen(1, "b".repeat(101))).to.be.revertedWith(
      "Error: CID dokumen terlalu panjang."
    );
  });

  it("film yang sudah dihapus tidak bisa ditautkan dokumen", async function () {
    await kontrak.connect(pemilik).hapusFilm(1);
    await expect(kontrak.connect(pemilik).simpanDokumen(1, CID_V1)).to.be.revertedWith(
      "Error: Film tidak ditemukan atau sudah dihapus."
    );
  });

  it("simpan ulang = CID terbaru berlaku; kedua penautan tetap tercatat sebagai jejak versi", async function () {
    await kontrak.connect(pemilik).simpanDokumen(1, CID_V0);
    await kontrak.connect(pemilik).simpanDokumen(1, CID_V1);
    expect(await kontrak.dokumenFilm(1)).to.equal(CID_V1);

    const jejak = await kontrak.queryFilter(kontrak.filters.DokumenDitautkan(1), 0, "latest");
    expect(jejak.map((e: any) => e.args.cid)).to.deep.equal([CID_V0, CID_V1]);
  });

  it("filter event per film (indexed id) hanya mengembalikan film yang dipilih", async function () {
    await kontrak.connect(pemilik).tambahFilm("Film B", "Sutradara B", 90, "Sinopsis B", 0);
    await kontrak.connect(pemilik).simpanDokumen(1, CID_V0);
    await kontrak.connect(pemilik).simpanDokumen(2, CID_V1);
    const hanya2 = await kontrak.queryFilter(kontrak.filters.DokumenDitautkan(2), 0, "latest");
    expect(hanya2.length).to.equal(1);
    expect(hanya2[0].args.cid).to.equal(CID_V1);
  });

  it("setelah transfer kepemilikan, pemilik baru yang berhak mengganti dokumen", async function () {
    await kontrak.connect(pemilik).simpanDokumen(1, CID_V0);
    await kontrak.connect(pemilik).transferKepemilikanFilm(1, bukanPemilik.address);
    await expect(kontrak.connect(pemilik).simpanDokumen(1, CID_V1)).to.be.revertedWith(
      "Error: Akses ditolak! Hanya pembuat film yang dapat mengubah data."
    );
    await kontrak.connect(bukanPemilik).simpanDokumen(1, CID_V1);
    expect(await kontrak.dokumenFilm(1)).to.equal(CID_V1);
  });
});
