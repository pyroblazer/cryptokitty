import React, { useMemo } from "react";
import { Kitty } from "../App";

interface Props { kitty: Kitty }

// Maps 4-bit trait values to visual properties
const BODY_COLORS   = ["#F9A8D4","#FCA5A5","#FCD34D","#86EFAC","#67E8F9","#A5B4FC","#F0ABFC","#FEB984","#C4B5FD","#6EE7B7","#E9D5FF","#BFDBFE","#FDE68A","#D1FAE5","#FEE2E2","#E0E7FF"];
const EYE_COLORS    = ["#1E3A5F","#065F46","#7C2D12","#1A1A2E","#0F4C75","#2D6A4F","#4A1942","#1B4332","#0D1B2A","#2C003E","#001845","#0A3622","#3D0000","#1C1C3D","#002D20","#1A0A00"];
const MOUTH_SHAPES  = ["smile","smirk","pout","grin","frown","beam","quirk","toothy","open","closed","sneer","sweet","playful","stern","goofy","noble"];

function decodeGenes(genes: bigint) {
  const n = Number(genes);
  return {
    bodyColor:  (n >> 0)  & 0xF,
    eyeColor:   (n >> 4)  & 0xF,
    pattern:    (n >> 8)  & 0xF,
    mouth:      (n >> 12) & 0xF,
    fur:        (n >> 16) & 0xF,
    eyeShape:   (n >> 20) & 0xF,
    stripe:     (n >> 24) & 0xF,
    spots:      (n >> 28) & 0xF,
  };
}

function KittySVG({ genes }: { genes: bigint }) {
  const t = useMemo(() => decodeGenes(genes), [genes]);
  const bodyColor  = BODY_COLORS[t.bodyColor];
  const eyeColor   = EYE_COLORS[t.eyeColor];
  const patternOp  = 0.1 + (t.pattern / 15) * 0.4;
  const stripeColor = `hsl(${t.stripe * 24}, 60%, 40%)`;
  const spotColor   = `hsl(${t.spots * 24 + 30}, 55%, 50%)`;

  return (
    <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      {/* Body */}
      <ellipse cx="60" cy="75" rx="32" ry="28" fill={bodyColor} />
      {/* Head */}
      <circle cx="60" cy="50" r="26" fill={bodyColor} />
      {/* Ears */}
      <polygon points="36,28 28,10 48,24" fill={bodyColor} />
      <polygon points="84,28 92,10 72,24" fill={bodyColor} />
      <polygon points="38,27 32,15 46,24" fill="#FFB6C1" opacity="0.7" />
      <polygon points="82,27 88,15 74,24" fill="#FFB6C1" opacity="0.7" />
      {/* Stripe pattern */}
      {t.fur > 7 && <>
        <ellipse cx="60" cy="70" rx="18" ry="5" fill={stripeColor} opacity={patternOp} />
        <ellipse cx="60" cy="80" rx="22" ry="4" fill={stripeColor} opacity={patternOp} />
      </>}
      {/* Spots */}
      {t.spots > 5 && <>
        <circle cx="45" cy="72" r="5" fill={spotColor} opacity="0.35" />
        <circle cx="73" cy="68" r="4" fill={spotColor} opacity="0.35" />
        <circle cx="58" cy="85" r="6" fill={spotColor} opacity="0.3" />
      </>}
      {/* Face: forehead pattern */}
      {t.pattern > 8 && <path d="M52,38 Q60,30 68,38" stroke={stripeColor} strokeWidth="2" fill="none" opacity="0.5" />}
      {/* Eyes */}
      <ellipse cx="50" cy="50" rx={t.eyeShape > 8 ? 7 : 6} ry={t.eyeShape < 4 ? 5 : 7} fill="white" />
      <ellipse cx="70" cy="50" rx={t.eyeShape > 8 ? 7 : 6} ry={t.eyeShape < 4 ? 5 : 7} fill="white" />
      <circle cx="50" cy="50" r="4" fill={eyeColor} />
      <circle cx="70" cy="50" r="4" fill={eyeColor} />
      <circle cx="51" cy="49" r="1.5" fill="white" opacity="0.8" />
      <circle cx="71" cy="49" r="1.5" fill="white" opacity="0.8" />
      {/* Nose */}
      <ellipse cx="60" cy="59" rx="4" ry="2.5" fill="#FF9999" />
      {/* Mouth */}
      {t.mouth < 8
        ? <path d="M54,63 Q60,69 66,63" stroke="#CC6699" strokeWidth="1.5" fill="none" />
        : <path d="M54,65 Q60,61 66,65" stroke="#CC6699" strokeWidth="1.5" fill="none" />
      }
      {/* Whiskers */}
      <line x1="30" y1="60" x2="52" y2="62" stroke="#888" strokeWidth="0.8" opacity="0.6" />
      <line x1="30" y1="64" x2="52" y2="64" stroke="#888" strokeWidth="0.8" opacity="0.6" />
      <line x1="90" y1="60" x2="68" y2="62" stroke="#888" strokeWidth="0.8" opacity="0.6" />
      <line x1="90" y1="64" x2="68" y2="64" stroke="#888" strokeWidth="0.8" opacity="0.6" />
      {/* Tail */}
      <path d="M90,90 Q110,70 100,55" stroke={bodyColor} strokeWidth="8" fill="none" strokeLinecap="round" />
      {/* Paws */}
      <ellipse cx="40" cy="100" rx="10" ry="7" fill={bodyColor} />
      <ellipse cx="80" cy="100" rx="10" ry="7" fill={bodyColor} />
    </svg>
  );
}

export default function KittyCard({ kitty }: Props) {
  const traits = useMemo(() => decodeGenes(kitty.genes), [kitty.genes]);
  const now     = Math.floor(Date.now() / 1000);
  const onCooldown = now < kitty.cooldownEnd;
  const cooldownLeft = kitty.cooldownEnd - now;

  return (
    <div className="kitty-card">
      <div className="kitty-visual">
        <KittySVG genes={kitty.genes} />
        <div className="kitty-id">#{kitty.id}</div>
      </div>
      <div className="kitty-info">
        <div className="kitty-header">
          <span className="gen-badge">Gen {kitty.generation}</span>
          {onCooldown && (
            <span className="cooldown-badge" title={`${cooldownLeft}s remaining`}>
              ❄️ Cooldown
            </span>
          )}
        </div>
        <div className="traits-grid">
          <span title="Body">🎨 {traits.bodyColor}</span>
          <span title="Eyes">👁️ {traits.eyeColor}</span>
          <span title="Pattern">🔷 {traits.pattern}</span>
          <span title="Fur">🧶 {traits.fur}</span>
        </div>
        {kitty.mumId > 0 && (
          <div className="parents">
            👩 #{kitty.mumId} × 👨 #{kitty.dadId}
          </div>
        )}
        <div className="birth-time">
          🐣 {new Date(kitty.birthTime * 1000).toLocaleDateString()}
        </div>
      </div>
    </div>
  );
}
