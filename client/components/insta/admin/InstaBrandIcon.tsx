"use client";

interface InstaBrandIconProps {
  size?: number;
  showWordmark?: boolean;
}

export default function InstaBrandIcon({
  size = 28,
  showWordmark = true,
}: InstaBrandIconProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className="rounded-[9px] bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white grid place-items-center shrink-0 shadow-sm shadow-[#dc2743]/25"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg
          width={Math.round(size * 0.6)}
          height={Math.round(size * 0.6)}
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1.1" fill="white" stroke="none" />
        </svg>
      </span>
      {showWordmark && (
        <span className="hidden md:inline-block instagram-font text-2xl leading-none text-ig-text tracking-normal">
          Instagram
        </span>
      )}
    </span>
  );
}