import React from "react";

interface Props {
  account: string;
  onConnect: () => void;
}

export default function WalletButton({ account, onConnect }: Props) {
  if (!account) {
    return (
      <button className="wallet-btn" onClick={onConnect}>
        Connect Wallet
      </button>
    );
  }
  return (
    <div className="wallet-connected">
      <span className="wallet-dot" />
      <span className="wallet-address">
        {account.slice(0, 6)}…{account.slice(-4)}
      </span>
    </div>
  );
}
