import type { NavIconName } from "../navigation";

export function NavIcon({ name }: { name: NavIconName }) {
  const common = {
    className: "nav-icon",
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    focusable: false,
    "aria-hidden": true,
  };

  switch (name) {
    case "overview":
      return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="4" rx="1" /><rect x="14" y="11" width="7" height="10" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></svg>;
    case "analytics":
      return <svg {...common}><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /><path d="m4 8 6-4 6 6 5-4" /></svg>;
    case "spark":
      return <svg {...common}><path d="M12 3l1.2 4.1L17 9l-3.8 1.9L12 15l-1.2-4.1L7 9l3.8-1.9L12 3Z" /><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15Z" /></svg>;
    case "inventory":
      return <svg {...common}><path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" /><path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v9" /></svg>;
    case "products":
      return <svg {...common}><path d="M4 5h16v14H4z" /><path d="M8 5V3h8v2M8 10h8M8 14h5" /></svg>;
    case "customers":
      return <svg {...common}><circle cx="9" cy="8" r="3" /><path d="M3.5 19c.8-3.2 2.7-5 5.5-5s4.7 1.8 5.5 5" /><path d="M16 8.5a2.5 2.5 0 1 0 0-5M16.5 14c2.1.4 3.5 1.9 4 4" /></svg>;
    case "collections":
      return <svg {...common}><rect x="3" y="4" width="7" height="7" rx="1" /><rect x="14" y="4" width="7" height="7" rx="1" /><rect x="3" y="15" width="7" height="5" rx="1" /><rect x="14" y="15" width="7" height="5" rx="1" /></svg>;
    case "orders":
      return <svg {...common}><path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21V3Z" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>;
    case "locations":
      return <svg {...common}><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
    case "ads":
      return <svg {...common}><path d="M4 12h3l9-5v10l-9-5H4v-4h3" /><path d="M7 12l1.5 6H12M19 9.5a4 4 0 0 1 0 5" /></svg>;
    case "campaigns":
      return <svg {...common}><path d="M4 18V9M10 18V5M16 18v-6" /><path d="M3 21h18" /><circle cx="4" cy="7" r="1" /><circle cx="10" cy="3" r="1" /><circle cx="16" cy="10" r="1" /></svg>;
    case "creatives":
      return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m7 15 3-3 2.5 2.5L16 11l3 4" /><circle cx="8" cy="8" r="1.5" /></svg>;
    case "matrix":
      return <svg {...common}><path d="M4 4h16v16H4zM4 10h16M10 4v16" /><path d="m13 14 2 2 4-5" /></svg>;
    case "reports":
      return <svg {...common}><path d="M6 3h9l3 3v15H6z" /><path d="M14 3v4h4M9 11h6M9 15h6M9 19h4" /></svg>;
    case "quality":
      return <svg {...common}><path d="m12 3 8 4v5c0 4.5-3 7.5-8 9-5-1.5-8-4.5-8-9V7l8-4Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></svg>;
    case "activity":
      return <svg {...common}><path d="M3 12h4l2-5 4 10 2-5h6" /></svg>;
    case "integrations":
      return <svg {...common}><path d="M8 12a4 4 0 0 1 4-4h2V5l5 5-5 5v-3h-2a4 4 0 0 1-4-4M16 12a4 4 0 0 1-4 4h-2v3l-5-5 5-5v3h2a4 4 0 0 1 4 4" /></svg>;
    case "developer":
      return <svg {...common}><path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14" /></svg>;
    case "settings":
      return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-4v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H3v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9A1.7 1.7 0 0 0 21 10h.1v4H21a1.7 1.7 0 0 0-1.6 1Z" /></svg>;
  }
}
