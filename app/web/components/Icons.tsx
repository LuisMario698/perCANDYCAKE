import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement> & { size?: number };

const base = (size = 20): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.85,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
});

export function IconSearch({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function IconClose({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function IconBag({ size = 20, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M6 8h12l-1 12H7L6 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

export function IconClock({ size = 16, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function IconUsers({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

export function IconCalendar({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <rect x="3" y="4" width="18" height="18" rx="3" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

export function IconPlus({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconArrowUp({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}

export function IconArrowLeft({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

export function IconArrowRight({ size = 16, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

export function IconChevron({ size = 16, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function IconCheck({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function IconUtensils({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M19 3v18M19 3c-2.5 0-4 2.5-4 6v3h4" />
    </svg>
  );
}

export function IconReceipt({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M5 3h14v18l-2.5-1.8L14 21l-2-1.8L10 21l-2.5-1.8L5 21V3Z" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </svg>
  );
}

export function IconStore({ size = 17, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="m3 9 1.5-5h15L21 9" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M5 12v8h14v-8M10 20v-5h4v5" />
    </svg>
  );
}

export function IconMapPin({ size = 17, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.8" />
    </svg>
  );
}

export function IconBell({ size = 17, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function IconBellOff({ size = 17, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M8.7 3A6 6 0 0 1 18 8c0 2.6.6 4.6 1.3 6M6 6.3C6 6.9 6 7.4 6 8c0 7-3 9-3 9h14" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20" />
    </svg>
  );
}

export function IconCake({ size = 17, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
      <path d="M4 16s.8-1 2-1 2.2 1.2 4 1.2 2.2-1.2 4-1.2 2.2 1.2 4 1.2 2-1 2-1" />
      <path d="M2 21h20M12 7v4M12 4h.01" />
    </svg>
  );
}

export function IconBanknote({ size = 17, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 12h.01M18 12h.01" />
    </svg>
  );
}

export function IconSettings({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

export function IconWhatsApp({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5Z" />
      <path d="M9.5 9.2c.2-.4.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.5-.1.7l-.5.6c.5 1 1.3 1.8 2.3 2.3l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.1.6-.5.8-.6.3-1.8.4-3.4-.3-1.6-.7-3.4-2.5-4.1-4.1-.7-1.6-.6-2.8-.3-3.4Z" />
    </svg>
  );
}

export function IconExternal({ size = 16, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

export function IconLogout({ size = 18, ...p }: Props) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}
