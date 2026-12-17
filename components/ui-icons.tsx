'use client';
import React from 'react';

/** Small stroke-icon set used by the redesigned Home screen and sidebar (24x24 grid). */
const PATHS: Record<string, string> = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  hash: 'M5 9h14M5 15h14M10 4L8 20M16 4l-2 16',
  board: 'M3 4h18v16H3zM9 4v16M15 4v10',
  video: 'M3 7h12v10H3zM15 11l6-4v10l-6-4',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5',
  fileText: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  gear: 'M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  rss: 'M5 19a1 1 0 100-2 1 1 0 000 2zM4 11a9 9 0 019 9M4 4a16 16 0 0116 16',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  bell: 'M6 16v-5a6 6 0 1112 0v5l2 2H4zM10 20a2 2 0 004 0',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  help: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 115 0c0 2-2.5 2-2.5 4M12 17v.5',
  checkSquare: 'M4 4h16v16H4zM8 12l3 3 5-6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  users: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11a3 3 0 100-6M21 20c0-2.5-1.5-4.5-4-5.5',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  cloudUp: 'M7 18a5 5 0 010-10 6 6 0 0111.5 2A4 4 0 0117 18M12 12v7M9 15l3-3 3 3',
  userPlus: 'M10 11a4 4 0 100-8 4 4 0 000 8zM3 21c0-4 3-7 7-7M18 8v6M15 11h6',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  chevDown: 'M6 9l6 6 6-6',
  chevRight: 'M9 6l6 6-6 6',
  chevLeft: 'M15 6l-6 6 6 6',
  plus: 'M12 5v14M5 12h14',
  logout: 'M9 4H5v16h4M16 8l4 4-4 4M20 12H9',
  type: 'M5 18L11 5l6 13M7.5 13h7M19 7v6',
  tag: 'M3 3h8l10 10-8 8L3 11z',
  palette: 'M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a4 4 0 004-4c0-5-4.5-10-9-10z',
  moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  hourglass: 'M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9',
  record: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 9a3 3 0 100 6 3 3 0 000-6z',
  cc: 'M3 5h18v14H3zM10 10a2 2 0 100 4M17 10a2 2 0 100 4',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.5.4.5 1 .5 1.6h6c0-.6 0-1.2.5-1.6A6 6 0 0012 3z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  play: 'M12 3a9 9 0 100 18 9 9 0 000-18zM10 8.5v7l6-3.5z',
  radio: 'M12 11a1 1 0 100 2 1 1 0 000-2zM8 8a5.7 5.7 0 000 8M16 8a5.7 5.7 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3',
  x: 'M6 6l12 12M18 6L6 18',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
};

export function Icon({ name, size = 18, color = 'currentColor', stroke = 1.8 }: { name: keyof typeof PATHS | string; size?: number; color?: string; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d={PATHS[name] || ''} />
    </svg>
  );
}

/** Deemona "D" brand mark (original shape, white on transparent). */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="10" fill="#FFFFFF" />
      <path d="M13 10h8.5a10 10 0 010 20H13z" fill="#4B2FB8" />
      <path d="M13 16h6.5a4 4 0 010 8H13z" fill="#FFFFFF" />
    </svg>
  );
}
