import React from "react";

export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dailywin-mark-grad" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2A8A6F" />
          <stop offset="1" stopColor="#155442" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#dailywin-mark-grad)" />
      <path
        d="M13 24.8L20.6 32.2L34.5 16.5"
        stroke="white"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="37.5" cy="10.5" r="5" fill="#FFB45E" stroke="#1B6350" strokeWidth="2.5" />
    </svg>
  );
}

export function Brand({
  size = 38,
  subtitle,
  className = "",
  light = false,
}: {
  size?: number;
  subtitle?: string;
  className?: string;
  light?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} className="shrink-0 drop-shadow-[0_6px_14px_rgba(21,84,66,0.22)]" />
      <div className="leading-none">
        <div
          className={`font-display text-[1.35rem] font-extrabold tracking-[-0.02em] ${
            light ? "text-white" : "text-ink"
          }`}
        >
          DailyWin
        </div>
        {subtitle ? (
          <div
            className={`mt-1 text-[0.68rem] font-semibold tracking-wide ${
              light ? "text-white/65" : "text-muted"
            }`}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
    </div>
  );
}
