import React, { useState } from "react";
import { ethers } from "ethers";
import { Kitty } from "../App";

interface Props {
  contract: ethers.Contract | null;
  kitties: Kitty[];
  onBred: () => void;
}

export default function BreedPanel({ contract, kitties, onBred }: Props) {
  const [mumId, setMumId] = useState<number | "">("");
  const [dadId, setDadId] = useState<number | "">("");
  const [breeding, setBreeding] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");

  const now = Math.floor(Date.now() / 1000);
  const readyKitties = kitties.filter((k) => !k.isGestating && now >= k.cooldownEnd);

  const breed = async () => {
    if (!contract || mumId === "" || dadId === "") return;
    if (mumId === dadId) { setError("Cannot breed a kitty with itself!"); return; }
    setError("");
    setTxHash("");
    setBreeding(true);
    try {
      const fee = await contract.breedingFee();
      const tx = await contract.breed(mumId, dadId, { value: fee });
      setTxHash(tx.hash);
      await tx.wait();
      setMumId("");
      setDadId("");
      onBred();
    } catch (err: any) {
      setError(err?.reason || err?.message || "Breeding failed");
    } finally {
      setBreeding(false);
    }
  };

  if (kitties.length < 2) {
    return (
      <section className="panel">
        <h2>Breed Kitties</h2>
        <div className="empty-state">
          <p>You need at least 2 kitties to breed. Mint some gen-0 kitties first!</p>
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>Breed Kitties</h2>
      <p className="panel-desc">
        Select a matron (mum) and sire (dad) from your collection. Both must not be on cooldown.
        A breeding fee applies.
      </p>

      <div className="breed-selectors">
        <div className="breed-select-group">
          <label>🐱 Matron (Mum)</label>
          <select value={mumId} onChange={(e) => setMumId(+e.target.value)}>
            <option value="">— Select Mum —</option>
            {readyKitties.map((k) => (
              <option key={k.id} value={k.id} disabled={k.id === dadId}>
                #{k.id} · Gen {k.generation}
              </option>
            ))}
          </select>
        </div>

        <div className="breed-heart">💕</div>

        <div className="breed-select-group">
          <label>🐱 Sire (Dad)</label>
          <select value={dadId} onChange={(e) => setDadId(+e.target.value)}>
            <option value="">— Select Dad —</option>
            {readyKitties.map((k) => (
              <option key={k.id} value={k.id} disabled={k.id === mumId}>
                #{k.id} · Gen {k.generation}
              </option>
            ))}
          </select>
        </div>
      </div>

      {mumId !== "" && dadId !== "" && mumId !== dadId && (
        <div className="breed-preview">
          <p>
            Offspring will be <strong>Gen {Math.max(
              kitties.find((k) => k.id === mumId)?.generation ?? 0,
              kitties.find((k) => k.id === dadId)?.generation ?? 0
            ) + 1}</strong> with mixed traits from both parents.
          </p>
          <p className="fee-note">Breeding fee: 0.01 ETH</p>
        </div>
      )}

      <div className="panel-actions">
        <button
          className="btn-primary"
          onClick={breed}
          disabled={breeding || mumId === "" || dadId === "" || mumId === dadId}
        >
          {breeding ? "Breeding…" : "🐣 Breed!"}
        </button>
      </div>

      {readyKitties.length < kitties.length && (
        <p className="cooldown-note">
          ❄️ {kitties.length - readyKitties.length} kitty/kitties hidden due to active cooldown.
        </p>
      )}

      {txHash && (
        <div className="tx-success">
          ✅ New kitty born!{" "}
          <a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">
            View tx
          </a>
        </div>
      )}
      {error && <div className="tx-error">❌ {error}</div>}
    </section>
  );
}
