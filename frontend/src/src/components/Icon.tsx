import type { SVGProps } from "react";

const PATHS = {
  home: "M3 10.5 12 3l9 7.5M5.5 9v10.5h13V9M10 19.5v-5h4v5",
  chat: "M4 5.5h16v10.5H9.5L5.5 20v-4H4z",
  plug: "M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3Z",
  file: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  settings: "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.3 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  send: "M12 19V5M5.5 11.5 12 5l6.5 6.5",
  stop: "M7 7h10v10H7z",
  copy: "M8.5 8.5h10v11h-10zM15.5 8.5v-3h-10v11h3",
  check: "M5 12.5 10 17.5 19 7",
  chevronDown: "M6 9.5 12 15.5 18 9.5",
  chevronRight: "M9.5 6 15.5 12 9.5 18",
  plus: "M12 5v14M5 12h14",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z",
  eyeOff: "M4 4l16 16M9.9 6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8M6.3 7.8A15.7 15.7 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.8-.4 4-.9M10 10a2.5 2.5 0 0 0 3.5 3.5",
  alert: "M12 4 2.8 20h18.4zM12 10v4.5M12 17.2v.1",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16.5 16.5 21 21",
  language: "M4 5h9M8.5 3v2M6 5c.5 3.5 3 6.500 6 8M12 5c-.8 3.8-3.500 7-7.500 9M13 21l4.500-10L22 21M14.600 17.500h5.800",
  palette: "M12 3a9 9 0 1 0 0 18c1.300 0 2-.8 2-1.800 0-1.300-1-1.600-1-2.700 0-.9.700-1.500 1.600-1.500H17a4 4 0 0 0 4-4C21 6.500 17 3 12 3ZM7.500 11.500v.1M10 7.500v.1M14.500 7.500v.1",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v4h16v-4",
  download: "M12 4v12M7 11l5 5 5-5M4 20h16",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6",
  key: "M14.500 9.500a4 4 0 1 1-3.200 6.400L9 18.200H6.500V20.500H4v-2.500l6-6a4 4 0 0 1 4.500-2.500ZM15.500 8.500v.1",
  bolt: "M13 3 5 13.500h6L10 21l8-10.500h-6z",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  sparkle: "M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM18.500 16l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v5.500M12 7.800v.1",
  shield: "M12 3 4.500 6v5.500c0 4.500 3 8 7.500 9.500 4.500-1.500 7.500-5 7.500-9.500V6z M9 12l2.200 2.200L15.500 10",
  arrowDown: "M12 5v14M6 13l6 6 6-6",
  external: "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5",
} as const;

export type IconName = keyof typeof PATHS;

interface Props extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: number;
  /** Mirror the icon in RTL (arrows, chevrons, send). */
  directional?: boolean;
}

export function Icon({ name, size = 20, directional, className, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`${directional ? "flip-rtl " : ""}${className ?? ""}`}
      style={{ flex: "none" }}
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Cloud Agent mark: a cloud contour with a single node, drawn to match the 1.7px icon stroke. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" style={{ flex: "none" }}>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="var(--accent-soft)" stroke="var(--line-strong)" />
      <path
        d="M10.500 21.500a4 4 0 0 1-.4-7.980A6 6 0 0 1 21.600 12.800 4.400 4.400 0 0 1 21.500 21.500z"
        stroke="var(--accent)" strokeWidth="1.8" strokeLinejoin="round"
      />
      <circle cx="16" cy="17.200" r="1.700" fill="var(--accent)" />
    </svg>
  );
}
