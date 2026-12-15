import React from "react";

type WordmarkProps = {
  onClick?: () => void;
};

/**
 * Bespoke geometric Xenon refraction prism mark (no square box wrapper, no chemical superscript).
 */
function XenonPrism() {
  return (
    <svg
      className="xe-brand-glyph"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.5 4.5L11.2 12L4.5 19.5H8.3L13.1 14.1L15.7 12L8.3 4.5H4.5Z"
        fill="#F4F6FA"
      />
      <path
        d="M19.5 4.5H15.7L12.1 8.6L14 10.7L19.5 4.5Z"
        fill="#5AC2FF"
      />
      <path
        d="M14 13.3L12.1 15.4L15.7 19.5H19.5L14 13.3Z"
        fill="#F4F6FA"
      />
    </svg>
  );
}

export function XenonWordmark({ onClick }: WordmarkProps) {
  if (onClick) {
    return (
      <button type="button" className="xe-brand" onClick={onClick}>
        <XenonPrism />
        <span>Xenon</span>
      </button>
    );
  }
  return (
    <span className="xe-brand">
      <XenonPrism />
      <span>Xenon</span>
    </span>
  );
}
