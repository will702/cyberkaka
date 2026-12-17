import React from "react";

export function XenonLogo() {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className="w-7 h-7 shrink-0"
      style={{ width: 28, height: 28 }}
    >
      <rect
        width="32"
        height="32"
        rx="8"
        fill="var(--accent-soft)"
        stroke="var(--accent-border)"
        strokeWidth="1.2"
      />
      <path
        d="M16 5.5 24.5 10.4v11.2L16 26.5 7.5 21.6V10.4Z"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.8"
      />
      <path
        d="M12.2 12.2 19.8 19.8M19.8 12.2 12.2 19.8"
        stroke="var(--text-primary)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.2" fill="var(--accent)" />
    </svg>
  );
}
