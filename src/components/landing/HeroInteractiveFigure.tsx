"use client";

import { Check, Sparkles } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const LIVE_FIXES = [
  { vague: '"ASAP"', verified: "June 20", tone: "bg-[#ffe81a] text-[#14151a]" },
  { vague: '"modern"', verified: "Minimal UI", tone: "bg-[#ffa3e0] text-[#14151a]" },
  { vague: '"etc."', verified: "4 pages", tone: "bg-[#79eca8] text-[#14151a]" },
  { vague: '"simple"', verified: "Stripe MVP", tone: "bg-[#93c5fd] text-[#14151a]" },
];

export function HeroInteractiveFigure() {
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [hovered, setHovered] = useState(false);
  const [fixIndex, setFixIndex] = useState(0);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;
    const id = window.setInterval(() => {
      setFixIndex((prev) => (prev + 1) % LIVE_FIXES.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 24;
    const rx = (0.5 - py) * 20;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  };

  const handleLeave = () => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const handleClick = () => {
    setFixIndex((prev) => (prev + 1) % LIVE_FIXES.length);
    setPulse(true);
    window.setTimeout(() => setPulse(false), 260);
  };

  const activeFix = LIVE_FIXES[fixIndex];

  return (
    <span
      className="relative inline-flex items-center justify-center align-middle mx-1 sm:mx-2"
      style={{ perspective: "900px" }}
    >
      <button
        ref={cardRef}
        type="button"
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handleLeave}
        aria-label={`Interactive 3D scope auditor figure. Currently showing ${activeFix.vague} verified to ${activeFix.verified}. Click to cycle example.`}
        className="group relative inline-flex h-[108px] w-[108px] sm:h-[136px] sm:w-[136px] lg:h-[152px] lg:w-[152px] cursor-pointer items-center justify-center rounded-[30px] border border-[#e3e6ef] bg-gradient-to-b from-white via-[#fafbff] to-[#f1f4fa] p-2 shadow-[0_20px_42px_-16px_rgba(20,21,26,0.22),0_4px_12px_-4px_rgba(37,99,235,0.1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${
            pulse ? 0.94 : hovered ? 1.04 : 1
          })`,
          transition: hovered
            ? "transform 110ms ease-out"
            : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Dynamic Cursor Specular Sheen */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[30px] opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.85), transparent 62%)`,
          }}
        />

        {/* Sculptural 3D Companion Avatar (Elevated Z-Layer) */}
        <span
          className="relative block h-full w-full overflow-hidden rounded-[22px]"
          style={{ transform: "translateZ(24px)" }}
        >
          <Image
            src="/visuals/hero-avatar.jpg"
            alt="BriefReady 3D scope auditor companion"
            width={160}
            height={160}
            priority
            className="h-full w-full object-contain brightness-[1.03] contrast-[1.04] mix-blend-multiply select-none"
          />
        </span>

        {/* Floating Depth Layer 1: Live Vague -> Verified Morph Token */}
        <span
          key={activeFix.vague}
          aria-hidden="true"
          className={`animate-word-pop pointer-events-none absolute -top-3.5 -left-6 sm:-left-9 inline-flex items-center gap-1 rounded-full border border-[#14151a]/15 px-2.5 py-1 font-sans text-[11px] sm:text-[12px] font-bold tracking-normal shadow-[0_10px_20px_-8px_rgba(20,21,26,0.28)] whitespace-nowrap ${activeFix.tone}`}
          style={{ transform: "translateZ(46px)" }}
        >
          <Sparkles className="h-3 w-3 shrink-0" />
          <span className="line-through opacity-65">{activeFix.vague}</span>
          <span>→</span>
          <span>{activeFix.verified}</span>
        </span>

        {/* Floating Depth Layer 2: Tactile Verified Seal Chip */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-2.5 -bottom-2.5 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border-2 border-white bg-[#16a34a] text-white shadow-[0_10px_20px_-6px_rgba(22,163,74,0.55)]"
          style={{ transform: "translateZ(52px)" }}
        >
          <Check className="h-4 w-4 stroke-[3]" />
        </span>
      </button>
    </span>
  );
}
