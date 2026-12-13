// scripts/deploy.js — deploy Hipelem (lokal / Sepolia) dengan pengaman keselamatan.
// Lokal  : npx hardhat run scripts/deploy.js --network localhost
// Sepolia: npx hardhat run scripts/deploy.js --network sepolia
import { network } from "hardhat";
import { mkdir, writeFile } from "node:fs/promises";

const CHAIN_LOKAL = 31337n;
// Akun #0 bawaan Hardhat: private key-nya PUBLIK (tercetak di `hardhat node`). Dilarang untuk testnet.
const AKUN_HARDHAT_0 = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const EXPLORER = { 11155111n: "https://sepolia.etherscan.io" };
const NAMA_JARINGAN = { 31337n: "Hardhat Local", 11155111n: "Sepolia" };

async function main() {
  const { ethers } = await network.create();
  const { chainId } = await ethers.provider.getNetwork();
  const nama = NAMA_JARINGAN[chainId] ?? `chain ${chainId}`;
  const publik = chainId !== CHAIN_LOKAL;

  const signers = await ethers.getSigners();
  if (signers.length === 0) {
    throw new Error(
      "Tidak ada akun deployer. Isi SEPOLIA_PRIVATE_KEY (npx hardhat keystore set SEPOLIA_PRIVATE_KEY) dengan akun pengujian BARU."
    );
  }
  const deployer = signers[0];
  const saldo = await ethers.provider.getBalance(deployer.address);
  console.log(`Jaringan : ${nama} (Chain ID ${chainId})`);
  console.log(`Deployer : ${deployer.address}`);
  console.log(`Saldo    : ${ethers.formatEther(saldo)} ETH`);

  if (publik) {
    if (deployer.address.toLowerCase() === AKUN_HARDHAT_0.toLowerCase()) {
      throw new Error(
        "DIBATALKAN: deployer adalah akun Hardhat #0 yang private key-nya publik. Pakai akun MetaMask BARU khusus praktikum."
      );
    }
    if (saldo === 0n) {
      throw new Error(
        "DIBATALKAN: saldo 0. Minta Sepolia ETH dari faucet ke alamat deployer di atas, lalu jalankan ulang."
      );
    }
  }

  const Kontrak = await ethers.getContractFactory("Hipelem");
  const kontrak = await Kontrak.deploy();
  const txDeploy = kontrak.deploymentTransaction();
  await kontrak.waitForDeployment();
  const receipt = await txDeploy.wait();
  const alamat = await kontrak.getAddress();

  console.log("");
  console.log("Alamat contract:", alamat);
  console.log("Hash tx deploy :", txDeploy.hash);
  console.log("Blok deploy    :", receipt.blockNumber);
  console.log("Gas terpakai   :", receipt.gasUsed.toString());

  const explorer = EXPLORER[chainId];
  if (explorer) {
    console.log("Etherscan (alamat):", `${explorer}/address/${alamat}`);
    console.log("Etherscan (tx)    :", `${explorer}/tx/${txDeploy.hash}`);
    console.log("");
    console.log("Isi di app.js, JARINGAN[11155111]:");
    console.log(`  alamat: "${alamat}",`);
    console.log(`  blokAwal: ${receipt.blockNumber},`);
    console.log("");
    console.log("Verifikasi Etherscan:");
    console.log(`  npx hardhat verify --network sepolia ${alamat}`);

    // catatan deploy (aman di-commit: hanya data publik, tanpa rahasia)
    await mkdir("deployments", { recursive: true });
    await writeFile(
      `deployments/${nama.toLowerCase()}.json`,
      JSON.stringify(
        {
          jaringan: nama,
          chainId: Number(chainId),
          alamat,
          txDeploy: txDeploy.hash,
          blokDeploy: receipt.blockNumber,
          deployer: deployer.address,
          waktu: new Date().toISOString(),
        },
        null,
        2
      ) + "\n"
    );
    console.log(`Catatan disimpan ke deployments/${nama.toLowerCase()}.json`);
  }
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exitCode = 1;
});