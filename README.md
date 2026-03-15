# 🐱 CryptoKitty — ERC721 Implementation

> A full-stack implementation of CryptoKitties concepts built on the ERC721 standard.
> Original CryptoKitties launched Nov 2017 — before ERC721 was proposed (Jan 2018).
> This project uses ERC721 for clarity and interoperability.

---

## Architecture

```
cryptokitty/
├── contracts/
│   └── CryptoKitty.sol          # ERC721 + custom kitty logic
├── test/
│   └── CryptoKitty.test.ts      # Comprehensive Hardhat test suite
├── scripts/
│   └── deploy.ts                # Deploy + seed script
├── frontend/
│   └── src/
│       ├── App.tsx              # Main React app
│       ├── components/
│       │   ├── KittyCard.tsx    # SVG kitty renderer
│       │   ├── MintPanel.tsx    # Gen-0 mint UI
│       │   ├── BreedPanel.tsx   # Breed UI
│       │   └── WalletButton.tsx
│       └── utils/
│           └── CryptoKitty.json # Auto-generated ABI + address
├── .github/workflows/ci.yml    # GitHub Actions CI/CD
└── hardhat.config.ts
```

---

## Contract Units

| Unit | Feature | Key Functions |
|------|---------|---------------|
| 1 | Contract setup (ERC721 + counter) | Constructor, `_tokenIdCounter` |
| 2 | Minting — Section 1 | `_createKitty()` internal, counter alignment |
| 3 | Minting — Section 2 | `_safeMint`, `KittyBorn` event |
| 4 | Gen-0 creation | `createGen0Kitty`, `batchCreateGen0` |
| 5 | Breeding — Section 1 | Validation: ownership, cooldowns, fee |
| 6 | Breeding — Section 2 | Gene mixing, offspring creation |

---

## DNA / Gene Layout

Each kitty carries a `uint256` gene integer encoding 8 traits in 4-bit slots:

```
Bits  0-3   Body Color  (16 variants)
Bits  4-7   Eye Color   (16 variants)
Bits  8-11  Pattern     (16 variants)
Bits 12-15  Mouth       (16 variants)
Bits 16-19  Fur         (16 variants)
Bits 20-23  Eye Shape   (16 variants)
Bits 24-27  Stripe      (16 variants)
Bits 28-31  Spots       (16 variants)
Bits 32-255 Reserved
```

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 18 |
| npm | ≥ 9 |
| Git | any |

For Mac — ensure Rosetta is **not** needed; Node ARM builds work natively.

---

## Quick Start

```bash
# 1. Clone and enter project
git clone https://github.com/pyroblazer/cryptokitty.git
cd cryptokitty

# 2. Install dependencies
npm install

# 3. Compile contracts
npm run compile

# 4. Run full test suite
npm test

# 5. Run tests with gas report
npm run test:gas

# 6. Check coverage
npm run test:coverage

# 7. Start local Hardhat node (new terminal)
npm run node

# 8. Deploy to localhost (another terminal)
npm run deploy:local

# 9. Start frontend
cd frontend && npm install && npm start
```

---

## Deployment (Testnet / Mainnet)

```bash
# Create .env file
cp .env.example .env
# Fill in SEPOLIA_RPC_URL, PRIVATE_KEY, ETHERSCAN_API_KEY

# Deploy to Sepolia testnet
npm run deploy:sepolia

# Verify on Etherscan
npx hardhat verify --network sepolia <DEPLOYED_ADDRESS>
```

---

## Git Best Practices

```bash
# Initial setup
git init
git add .
git commit -m "feat: initial CryptoKitty ERC721 implementation"

# Branch strategy
git checkout -b feature/breeding-cooldowns
git checkout -b fix/gene-encoding

# Conventional commits
# feat: new feature
# fix: bug fix
# test: add/update tests
# docs: documentation
# refactor: code change (no feature/fix)
```

---

## Security Considerations

- **ReentrancyGuard** on `breed()` and `withdraw()`
- **Pausable** for emergency stop
- **Ownable** restricts gen-0 minting to owner
- **Cooldown system** prevents rapid breeding exploitation
- **Fee forwarded immediately** in `breed()` — no lockup
- ⚠️ `_mixGenes()` uses `block.prevrandao` — not secure for mainnet. Use **Chainlink VRF** in production.

---

## CI/CD Pipeline (GitHub Actions)

On every push/PR:
1. **Lint** — Solhint (Solidity) + ESLint (TypeScript)
2. **Test** — Full Hardhat suite
3. **Gas Report** — Printed in CI output
4. **Coverage** — Uploaded to Codecov
5. **Slither** — Static security analysis
6. **Deploy Preview** — Auto-deploy to Sepolia on `develop` branch

---

## Frontend Features

- 🔗 MetaMask wallet connection
- 🎨 Live SVG kitty renderer (traits from on-chain genes)
- ✨ Gen-0 mint panel with trait sliders + randomizer
- 🐣 Breed panel with cooldown indicators
- 📱 Responsive grid layout
- 🌙 Dark theme with purple/pink palette

---

## License

MIT — Educational use. Not audited for production deployment.
