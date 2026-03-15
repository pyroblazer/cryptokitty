import React, { useState } from "react";
import { ethers } from "ethers";

interface Props {
  contract: ethers.Contract | null;
  onMinted: () => void;
}

const TRAIT_NAMES = ["Body Color","Eye Color","Pattern","Mouth","Fur","Eye Shape","Stripe","Spots"];
const TRAIT_KEYS  = ["bodyColor","eyeColor","pattern","mouth","fur","eyeShape","stripe","spots"] as const;

export default function MintPanel({ contract, onMinted }: Props) {
  const [traits, setTraits] = useState<Record<string, number>>(() =>
    Object.fromEntries(TRAIT_KEYS.map((k) => [k, Math.floor(Math.random() * 16)]))
  );
  const [minting, setMinting] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");

  const handleTrait = (key: string, val: number) => {
    setTraits((prev) => ({ ...prev, [key]: Math.min(15, Math.max(0, val)) }));
  };

  const randomize = () => {
    setTraits(Object.fromEntries(TRAIT_KEYS.map((k) => [k, Math.floor(Math.random() * 16)])));
  };

  const mint = async () => {
    if (!contract) return;
    setError("");
    setTxHash("");
    setMinting(true);
    try {
      const genes = await contract.encodeGenes(
        ...TRAIT_KEYS.map((k) => traits[k])
      );
      const tx = await contract.createGen0Kitty(genes);
      setTxHash(tx.hash);
      await tx.wait();
      onMinted();
    } catch (err: any) {
      setError(err?.reason || err?.message || "Transaction failed");
    } finally {
      setMinting(false);
    }
  };

  return (
    <section className="panel">
      <h2>Mint a Gen-0 Kitty</h2>
      <p className="panel-desc">
        Owner-only: craft a kitty's DNA by setting each of the 8 traits (0–15).
      </p>

      <div className="traits-editor">
        {TRAIT_KEYS.map((key, i) => (
          <div key={key} className="trait-row">
            <label>{TRAIT_NAMES[i]}</label>
            <input
              type="range"
              min={0}
              max={15}
              value={traits[key]}
              onChange={(e) => handleTrait(key, +e.target.value)}
            />
            <span className="trait-val">{traits[key]}</span>
          </div>
        ))}
      </div>

      <div className="panel-actions">
        <button className="btn-secondary" onClick={randomize}>🎲 Randomize</button>
        <button className="btn-primary" onClick={mint} disabled={minting}>
          {minting ? "Minting…" : "✨ Mint Kitty"}
        </button>
      </div>

      {txHash && (
        <div className="tx-success">
          ✅ Minted!{" "}
          <a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">
            View on Etherscan
          </a>
        </div>
      )}
      {error && <div className="tx-error">❌ {error}</div>}
    </section>
  );
}
