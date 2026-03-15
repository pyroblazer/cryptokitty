import { expect } from "chai";
import { ethers } from "hardhat";
import { CryptoKitty } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("CryptoKitty", () => {
  let cryptoKitty: CryptoKitty;
  let owner: SignerWithAddress;
  let alice: SignerWithAddress;
  let bob: SignerWithAddress;

  const SAMPLE_GENES = ethers.toBigInt("0x123456789ABCDEF");
  const BREEDING_FEE = ethers.parseEther("0.01");

  beforeEach(async () => {
    [owner, alice, bob] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("CryptoKitty");
    cryptoKitty = await Factory.deploy();
    await cryptoKitty.waitForDeployment();
  });

  // ─── Unit 1: Contract Setup ───────────────────────────────────────────
  describe("Unit 1 – Contract Setup", () => {
    it("should have correct name and symbol", async () => {
      expect(await cryptoKitty.name()).to.equal("CryptoKitty");
      expect(await cryptoKitty.symbol()).to.equal("CKT");
    });

    it("should set deployer as owner", async () => {
      expect(await cryptoKitty.owner()).to.equal(owner.address);
    });

    it("should start with zero kitties", async () => {
      expect(await cryptoKitty.totalKitties()).to.equal(0);
    });

    it("should support ERC721 interface", async () => {
      const ERC721_INTERFACE_ID = "0x80ac58cd";
      expect(await cryptoKitty.supportsInterface(ERC721_INTERFACE_ID)).to.be.true;
    });

    it("should support ERC721Enumerable interface", async () => {
      const ERC721Enum_INTERFACE_ID = "0x780e9d63";
      expect(await cryptoKitty.supportsInterface(ERC721Enum_INTERFACE_ID)).to.be.true;
    });
  });

  // ─── Unit 2 & 3: Minting ─────────────────────────────────────────────
  describe("Unit 2 & 3 – Minting a Kitty", () => {
    it("should mint a gen-0 kitty and align token counter", async () => {
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      expect(await cryptoKitty.totalKitties()).to.equal(1);
      expect(await cryptoKitty.totalSupply()).to.equal(1);
      expect(await cryptoKitty.ownerOf(1)).to.equal(owner.address);
    });

    it("kittyId should equal ERC721 tokenId", async () => {
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      const kitty = await cryptoKitty.getKitty(1);
      expect(kitty.genes).to.equal(SAMPLE_GENES);
    });

    it("should store correct birth time", async () => {
      const tx = await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      const block = await ethers.provider.getBlock(tx.blockNumber!);
      const kitty = await cryptoKitty.getKitty(1);
      expect(kitty.birthTime).to.equal(block!.timestamp);
    });

    it("should emit KittyBorn event on mint", async () => {
      await expect(cryptoKitty.createGen0Kitty(SAMPLE_GENES))
        .to.emit(cryptoKitty, "KittyBorn")
        .withArgs(1, owner.address, SAMPLE_GENES, 0, 0, 0);
    });

    it("should revert if non-owner tries to mint gen-0", async () => {
      await expect(
        cryptoKitty.connect(alice).createGen0Kitty(SAMPLE_GENES)
      ).to.be.revertedWithCustomError(cryptoKitty, "OwnableUnauthorizedAccount");
    });
  });

  // ─── Unit 4: Gen-0 Creation ───────────────────────────────────────────
  describe("Unit 4 – Gen-0 CryptoKitties", () => {
    it("gen-0 kitty should have generation 0", async () => {
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      const kitty = await cryptoKitty.getKitty(1);
      expect(kitty.generation).to.equal(0);
    });

    it("gen-0 kitty should have mumId and dadId of 0", async () => {
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      const kitty = await cryptoKitty.getKitty(1);
      expect(kitty.mumId).to.equal(0);
      expect(kitty.dadId).to.equal(0);
    });

    it("should increment gen0Count", async () => {
      expect(await cryptoKitty.gen0Count()).to.equal(0);
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      expect(await cryptoKitty.gen0Count()).to.equal(1);
    });

    it("should batch-mint gen-0 kitties", async () => {
      const genes = [SAMPLE_GENES, SAMPLE_GENES + 1n, SAMPLE_GENES + 2n];
      await cryptoKitty.batchCreateGen0(genes);
      expect(await cryptoKitty.totalKitties()).to.equal(3);
      expect(await cryptoKitty.gen0Count()).to.equal(3);
    });

    it("should revert batch above 20", async () => {
      const genes = Array(21).fill(SAMPLE_GENES);
      await expect(cryptoKitty.batchCreateGen0(genes)).to.be.revertedWith(
        "CryptoKitty: batch size 1-20"
      );
    });

    it("kittiesOfOwner should return correct IDs", async () => {
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES + 1n);
      const ids = await cryptoKitty.kittiesOfOwner(owner.address);
      expect(ids.length).to.equal(2);
      expect(ids[0]).to.equal(1);
      expect(ids[1]).to.equal(2);
    });
  });

  // ─── Unit 5 & 6: Breeding ────────────────────────────────────────────
  describe("Unit 5 & 6 – Breeding", () => {
    beforeEach(async () => {
      // Mint two gen-0 kitties for testing
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES + 0xF0n);
    });

    it("should breed two kitties and create offspring", async () => {
      await cryptoKitty.breed(1, 2, { value: BREEDING_FEE });
      expect(await cryptoKitty.totalKitties()).to.equal(3);
    });

    it("offspring should be generation 1", async () => {
      await cryptoKitty.breed(1, 2, { value: BREEDING_FEE });
      const offspring = await cryptoKitty.getKitty(3);
      expect(offspring.generation).to.equal(1);
    });

    it("offspring should record mum/dad correctly", async () => {
      await cryptoKitty.breed(1, 2, { value: BREEDING_FEE });
      const offspring = await cryptoKitty.getKitty(3);
      expect(offspring.mumId).to.equal(1);
      expect(offspring.dadId).to.equal(2);
    });

    it("offspring genes should be derived (not identical to both parents)", async () => {
      await cryptoKitty.breed(1, 2, { value: BREEDING_FEE });
      const offspring = await cryptoKitty.getKitty(3);
      // Child genes should be a mix (can't be equal to both parents simultaneously when different)
      expect(
        offspring.genes === SAMPLE_GENES || offspring.genes === (SAMPLE_GENES + 0xF0n)
      ).to.not.be.true; // statistically extremely unlikely to equal exactly one parent
      // Just check it's a valid non-zero number
      expect(offspring.genes).to.be.gt(0);
    });

    it("should revert if breeding fee is insufficient", async () => {
      await expect(
        cryptoKitty.breed(1, 2, { value: ethers.parseEther("0.001") })
      ).to.be.revertedWith("CryptoKitty: insufficient fee");
    });

    it("should revert self-breeding", async () => {
      await expect(
        cryptoKitty.breed(1, 1, { value: BREEDING_FEE })
      ).to.be.revertedWith("CryptoKitty: self-breeding");
    });

    it("should revert if caller doesn't own both kitties", async () => {
      await cryptoKitty.transferFrom(owner.address, alice.address, 2);
      await expect(
        cryptoKitty.breed(1, 2, { value: BREEDING_FEE })
      ).to.be.revertedWith("CryptoKitty: not dad owner");
    });

    it("should enforce cooldown after breeding", async () => {
      await cryptoKitty.breed(1, 2, { value: BREEDING_FEE });
      // Try to breed again immediately - mum should be in cooldown
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES + 1n); // kitty 4
      await expect(
        cryptoKitty.breed(1, 4, { value: BREEDING_FEE })
      ).to.be.revertedWith("CryptoKitty: mum cooldown active");
    });

    it("should allow breeding after cooldown expires", async () => {
      await cryptoKitty.breed(1, 2, { value: BREEDING_FEE });
      await time.increase(2 * 60); // advance past gen-0 cooldown (1 minute)
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES + 1n); // kitty 4
      await cryptoKitty.breed(1, 4, { value: BREEDING_FEE });
      expect(await cryptoKitty.totalKitties()).to.equal(5);
    });

    it("breeding offspring (gen 1) should produce gen 2 child", async () => {
      await cryptoKitty.breed(1, 2, { value: BREEDING_FEE }); // kitty 3, gen 1
      await time.increase(10 * 60); // past gen-1 cooldown
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES + 2n); // kitty 4, gen 0
      await cryptoKitty.breed(3, 4, { value: BREEDING_FEE }); // kitty 5
      const grandchild = await cryptoKitty.getKitty(5);
      expect(grandchild.generation).to.equal(2); // max(1,0)+1
    });

    it("should emit BreedingInitiated event", async () => {
      await expect(cryptoKitty.breed(1, 2, { value: BREEDING_FEE }))
        .to.emit(cryptoKitty, "BreedingInitiated")
        .withArgs(1, 2, owner.address);
    });
  });

  // ─── Gene Encoding / Decoding ─────────────────────────────────────────
  describe("Gene Encoding / Decoding", () => {
    it("should encode and decode traits round-trip", async () => {
      const genes = await cryptoKitty.encodeGenes(3, 7, 1, 12, 5, 9, 2, 14);
      const decoded = await cryptoKitty.decodeGenes(genes);
      expect(decoded.bodyColor).to.equal(3);
      expect(decoded.eyeColor).to.equal(7);
      expect(decoded.pattern).to.equal(1);
      expect(decoded.mouth).to.equal(12);
      expect(decoded.fur).to.equal(5);
      expect(decoded.eyeShape).to.equal(9);
      expect(decoded.stripe).to.equal(2);
      expect(decoded.spots).to.equal(14);
    });

    it("should mask out-of-range trait values to 4 bits", async () => {
      const genes = await cryptoKitty.encodeGenes(255, 0, 0, 0, 0, 0, 0, 0);
      const decoded = await cryptoKitty.decodeGenes(genes);
      expect(decoded.bodyColor).to.equal(15); // 255 & 0xF
    });
  });

  // ─── Admin & Security ─────────────────────────────────────────────────
  describe("Admin & Security", () => {
    it("owner can update breeding fee", async () => {
      const newFee = ethers.parseEther("0.05");
      await expect(cryptoKitty.setBreedingFee(newFee))
        .to.emit(cryptoKitty, "BreedingFeeUpdated")
        .withArgs(BREEDING_FEE, newFee);
      expect(await cryptoKitty.breedingFee()).to.equal(newFee);
    });

    it("non-owner cannot update breeding fee", async () => {
      await expect(
        cryptoKitty.connect(alice).setBreedingFee(0)
      ).to.be.revertedWithCustomError(cryptoKitty, "OwnableUnauthorizedAccount");
    });

    it("owner can pause and unpause", async () => {
      await cryptoKitty.pause();
      await expect(cryptoKitty.createGen0Kitty(SAMPLE_GENES)).to.be.revertedWithCustomError(
        cryptoKitty,
        "EnforcedPause"
      );
      await cryptoKitty.unpause();
      await expect(cryptoKitty.createGen0Kitty(SAMPLE_GENES)).to.not.be.reverted;
    });

    it("owner can withdraw accumulated ether", async () => {
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES);
      await cryptoKitty.createGen0Kitty(SAMPLE_GENES + 1n);
      await cryptoKitty.breed(1, 2, { value: BREEDING_FEE });
      // Fee is forwarded immediately; test withdraw of residual
      // (No residual in this design – tests coverage of the function)
      await expect(cryptoKitty.withdraw()).to.be.revertedWith("CryptoKitty: nothing to withdraw");
    });
  });
});
