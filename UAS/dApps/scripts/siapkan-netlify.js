// scripts/siapkan-netlify.js — menyiapkan folder frontend untuk Netlify Drop (Praktikum 15, Tahap 11)
// Jalankan: node scripts/siapkan-netlify.js
// Hasil   : dist/netlify/ berisi HANYA index.html, app.js, global.css (varian publik: hanya Sepolia).
import { readFile, writeFile, mkdir, rm, readdir, stat } from "node:fs/promises";

const FILE = ["index.html", "app.js", "global.css"];
const KELUAR = "dist/netlify";
const gagal = [];

let app = await readFile("app.js", "utf8");

// 1) Varian publik: buang entri jaringan lokal (di antara penanda) supaya tidak ada alamat lokal di frontend publik.
const penanda = /[ \t]*\/\/ \[LOKAL-MULAI\][\s\S]*?\/\/ \[LOKAL-SELESAI\][ \t]*\r?\n/;
if (!penanda.test(app)) gagal.push("Penanda [LOKAL-MULAI]/[LOKAL-SELESAI] tidak ditemukan di app.js.");
app = app.replace(penanda, "");

// 2) Alamat Sepolia harus sudah diisi.
const sepolia = app.match(/11155111:\s*\{[\s\S]*?alamat:\s*"([^"]*)"/);
if (!sepolia || !/^0x[0-9a-fA-F]{40}$/.test(sepolia[1])) {
  gagal.push("Alamat Sepolia di app.js (JARINGAN[11155111].alamat) belum diisi dengan alamat contract hasil deploy.");
}

// 3) Pemindai rahasia pada ketiga file yang akan diunggah.
const isi = { "index.html": await readFile("index.html", "utf8"), "app.js": app, "global.css": await readFile("global.css", "utf8") };
const POLA_RAHASIA = [
  [/0x[0-9a-fA-F]{64}\b/, "string 0x + 64 heks (mirip private key)"],
  [/PRIVATE_KEY|privateKey/i, "kata PRIVATE_KEY"],
  [/mnemonic|seed ?phrase/i, "kata mnemonic/seed phrase"],
  [/(alchemy\.com|infura\.io)\/v\d\/[A-Za-z0-9]{10,}/i, "RPC URL berisi API key"],
  [/0x5FbDB2315678afecb367f032d93F642f64180aa3/i, "alamat contract lokal"],
];
for (const [nama, teks] of Object.entries(isi)) {
  for (const [pola, arti] of POLA_RAHASIA) {
    if (pola.test(teks)) gagal.push(`${nama}: ditemukan ${arti}.`);
  }
}

if (gagal.length) {
  console.error("DIBATALKAN — perbaiki dulu:");
  for (const g of gagal) console.error("  ✘", g);
  process.exit(1);
}

await rm(KELUAR, { recursive: true, force: true });
await mkdir(KELUAR, { recursive: true });
for (const nama of FILE) await writeFile(`${KELUAR}/${nama}`, isi[nama]);

console.log(`Siap diunggah: ${KELUAR}/`);
for (const nama of await readdir(KELUAR)) {
  console.log(`  ✔ ${nama} (${(await stat(`${KELUAR}/${nama}`)).size} byte)`);
}
console.log("Pemindai rahasia: bersih. Seret folder ini ke https://app.netlify.com/drop");
