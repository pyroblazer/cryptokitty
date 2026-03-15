import React, { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import KittyCard from "./components/KittyCard";
import MintPanel from "./components/MintPanel";
import BreedPanel from "./components/BreedPanel";
import WalletButton from "./components/WalletButton";
import "./App.css";

export interface Kitty {
  id: number;
  genes: bigint;
  birthTime: number;
  mumId: number;
  dadId: number;
  generation: number;
  isGestating: boolean;
  cooldownEnd: number;
}

export default function App() {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [contract, setContract] = useState<ethers.Contract | null>(null);
  const [account, setAccount] = useState<string>("");
  const [kitties, setKitties] = useState<Kitty[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"my-kitties" | "mint" | "breed">("my-kitties");

  const connectWallet = useCallback(async () => {
    if (!(window as any).ethereum) {
      alert("Please install MetaMask!");
      return;
    }
    const _provider = new ethers.BrowserProvider((window as any).ethereum);
    const _signer = await _provider.getSigner();
    const address = await _signer.getAddress();

    const { abi, address: contractAddress } = await import("./utils/CryptoKitty.json");
    const _contract = new ethers.Contract(contractAddress, abi, _signer);

    setProvider(_provider);
    setSigner(_signer);
    setContract(_contract);
    setAccount(address);
  }, []);

  const loadKitties = useCallback(async () => {
    if (!contract || !account) return;
    setLoading(true);
    try {
      const ids: bigint[] = await contract.kittiesOfOwner(account);
      const data = await Promise.all(
        ids.map(async (id) => {
          const k = await contract.getKitty(id);
          return {
            id: Number(id),
            genes: k.genes,
            birthTime: Number(k.birthTime),
            mumId: Number(k.mumId),
            dadId: Number(k.dadId),
            generation: Number(k.generation),
            isGestating: k.isGestating,
            cooldownEnd: Number(k.cooldownEnd),
          } as Kitty;
        })
      );
      setKitties(data);
    } finally {
      setLoading(false);
    }
  }, [contract, account]);

  useEffect(() => {
    loadKitties();
  }, [loadKitties]);

  return (
    <div className="app">
      <header className="header">
        <div className="logo">
          <span className="logo-icon">🐱</span>
          <span className="logo-text">CryptoKitty</span>
          <span className="logo-badge">ERC-721</span>
        </div>
        <nav className="nav">
          {(["my-kitties", "mint", "breed"] as const).map((t) => (
            <button
              key={t}
              className={`nav-btn ${tab === t ? "active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t === "my-kitties" ? "My Kitties" : t === "mint" ? "Mint Gen-0" : "Breed"}
            </button>
          ))}
        </nav>
        <WalletButton account={account} onConnect={connectWallet} />
      </header>

      <main className="main">
        {!account ? (
          <div className="connect-prompt">
            <div className="connect-cat">🐱</div>
            <h2>Welcome to CryptoKitty</h2>
            <p>Connect your wallet to start collecting and breeding unique digital cats.</p>
            <button className="btn-primary" onClick={connectWallet}>
              Connect Wallet
            </button>
          </div>
        ) : (
          <>
            {tab === "my-kitties" && (
              <section>
                <div className="section-header">
                  <h2>My Kitties <span className="count">{kitties.length}</span></h2>
                  <button className="btn-sm" onClick={loadKitties} disabled={loading}>
                    {loading ? "Loading…" : "↻ Refresh"}
                  </button>
                </div>
                {kitties.length === 0 && !loading ? (
                  <div className="empty-state">
                    <p>No kitties yet — mint a gen-0 or breed your first!</p>
                  </div>
                ) : (
                  <div className="kitty-grid">
                    {kitties.map((k) => (
                      <KittyCard key={k.id} kitty={k} />
                    ))}
                  </div>
                )}
              </section>
            )}
            {tab === "mint" && (
              <MintPanel contract={contract} onMinted={loadKitties} />
            )}
            {tab === "breed" && (
              <BreedPanel contract={contract} kitties={kitties} onBred={loadKitties} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
