// scripts/cek-sepolia.js — cek koneksi Sepolia TANPA mengirim transaksi dan TANPA menampilkan rahasia.
// Jalankan: npx hardhat run scripts/cek-sepolia.js --network sepolia
import hre from "hardhat";
import { network } from "hardhat";

const ETHERSCAN_V2 = "https://api.etherscan.io/v2/api";

async function cekRpcDanAkun() {
  const { ethers } = await network.create();
  const net = await ethers.provider.getNetwork();
  const blok = await ethers.provider.getBlockNumber();
  console.log(`[1] RPC            : OK — Chain ID ${net.chainId}, blok terbaru ${blok}`);
  if (net.chainId !== 11155111n) {
    console.log("    ✘ Bukan Sepolia (11155111). Periksa SEPOLIA_RPC_URL (harus endpoint Ethereum Sepolia).");
  }

  const signers = await ethers.getSigners();
  if (signers.length === 0) {
    console.log("[2] Private key    : ✘ tidak ada akun. Isi SEPOLIA_PRIVATE_KEY.");
    return;
  }
  const saldo = await ethers.provider.getBalance(signers[0].address);
  console.log(`[2] Akun deployer  : ${signers[0].address}`);
  console.log("    (bandingkan dengan alamat akun di MetaMask — harus sama persis)");
  console.log(`[3] Saldo          : ${ethers.formatEther(saldo)} SepoliaETH ${saldo === 0n ? "✘ masih 0 — minta faucet" : "✔"}`);
}

async function cekEtherscan() {
  try {
    const kunci = await hre.config.verify.etherscan.apiKey.get();
    const url = `${ETHERSCAN_V2}?chainid=11155111&module=proxy&action=eth_blockNumber&apikey=${encodeURIComponent(kunci)}`;
    const res = await fetch(url);
    const j = await res.json();
    if (j.result && /^0x[0-9a-f]+$/i.test(String(j.result))) {
      console.log(`[4] API key Etherscan: OK — blok Sepolia ${parseInt(j.result, 16)}`);
    } else {
      // pesan Etherscan tidak memuat key; aman dicetak
      console.log(`[4] API key Etherscan: ✘ ditolak — ${j.result ?? j.message ?? "respons tidak dikenal"}`);
    }
  } catch (e) {
    console.log(`[4] API key Etherscan: ✘ tidak bisa diperiksa — ${e.message?.split("\n")[0]}`);
  }
}

await cekRpcDanAkun();
await cekEtherscan();
