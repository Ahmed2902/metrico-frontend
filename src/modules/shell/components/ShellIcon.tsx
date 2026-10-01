type ShellIconName = "refresh" | "sun" | "moon" | "activity" | "menu" | "close";

export function ShellIcon({ name, size = 18 }: { name: ShellIconName; size?: number }) {
  const common = {
    className: "shell-icon",
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    focusable: false,
    "aria-hidden": true,
  };

  switch (name) {
    case "refresh":
      return <svg {...common}><path d="M20 7v5h-5" /><path d="M4.9 17a8 8 0 0 0 13.7-3M4 12a8 8 0 0 1 13.7-5" /><path d="M4 17v-5h5" /></svg>;
    case "sun":
      return <svg {...common}><circle cx="12" cy="12" r="3.5" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></svg>;
    case "moon":
      return <svg {...common}><path d="M20.2 15.2A8.2 8.2 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" /></svg>;
    case "activity":
      return <svg {...common}><path d="M3 12h4l2.1-5 4.2 10 2.1-5H21" /><circle cx="12" cy="12" r="9" opacity=".28" /></svg>;
    case "menu":
      return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
    case "close":
      return <svg {...common}><path d="m6 6 12 12M18 6 6 18" /></svg>;
  }
}
