"use client";

import Link from "next/link";

interface BrandMarkProps {
  href?: string;
  inverted?: boolean;
}

export function BrandMark({ href = "/", inverted = false }: BrandMarkProps) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] rounded-lg"
    >
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-[10px] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] ${
          inverted
            ? "bg-white text-[var(--bg-obsidian)]"
            : "bg-[var(--bg-obsidian)] text-white"
        }`}
        aria-hidden="true"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="3.2"
            y="2.6"
            width="13.6"
            height="14.8"
            rx="3.2"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M6.8 10.2L9.1 12.5L13.5 7.7"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span
        className={`font-display text-[1.125rem] font-semibold tracking-[-0.03em] ${
          inverted ? "text-white" : "text-[var(--ink-primary)]"
        }`}
      >
        BriefReady
      </span>
    </Link>
  );
}
