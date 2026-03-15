import { ethers, network } from "hardhat";
import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

async function main() {
  console.log("\n🐱  CryptoKitty Deployment");
  console.log("══════════════════════════════");

  const [deployer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(deployer.address);

  console.log(`Network  : ${network.name}`);
  console.log(`Deployer : ${deployer.address}`);
  console.log(`Balance  : ${ethers.formatEther(balance)} ETH\n`);

  console.log("Deploying CryptoKitty...");
  const Factory = await ethers.getContractFactory("CryptoKitty");
  const cryptoKitty = await Factory.deploy();
  await cryptoKitty.waitForDeployment();

  const address = await cryptoKitty.getAddress();
  console.log(`✅ CryptoKitty deployed to: ${address}`);

  // ── Mint a few gen-0 kitties for demo ──────────────────────────────
  if (network.name !== "mainnet") {
    console.log("\nMinting sample gen-0 kitties...");

    const sampleGenes = [
      await cryptoKitty.encodeGenes(3, 7, 1, 12, 5, 9,  2, 14),
      await cryptoKitty.encodeGenes(1, 2, 3,  4, 5, 6,  7,  8),
      await cryptoKitty.encodeGenes(15,0,15,  0,15, 0, 15,  0),
    ];

    await cryptoKitty.batchCreateGen0(sampleGenes);
    console.log(`✅ Minted 3 gen-0 kitties`);
  }

  // ── Save deployment info ───────────────────────────────────────────
  const deployInfo = {
    network: network.name,
    address,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    blockNumber: await ethers.provider.getBlockNumber(),
  };

  const deployDir = join(__dirname, "../deployments");
  if (!existsSync(deployDir)) mkdirSync(deployDir, { recursive: true });

  const outPath = join(deployDir, `${network.name}.json`);
  writeFileSync(outPath, JSON.stringify(deployInfo, null, 2));
  console.log(`\n📄 Deployment info saved to ${outPath}`);

  // ── Copy ABI to frontend ───────────────────────────────────────────
  const frontendDir = join(__dirname, "../frontend/src/utils");
  if (!existsSync(frontendDir)) mkdirSync(frontendDir, { recursive: true });

  const abiPath = join(frontendDir, "CryptoKitty.json");
  const artifact = require(`../artifacts/contracts/CryptoKitty.sol/CryptoKitty.json`);
  writeFileSync(
    abiPath,
    JSON.stringify({ address, abi: artifact.abi }, null, 2)
  );
  console.log(`📋 ABI + address written to frontend\n`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
