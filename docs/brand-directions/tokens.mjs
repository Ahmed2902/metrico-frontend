/* The three palettes. Every role has a light and a dark value. check.mjs tests contrast and colour-blind separation. */
export const TOKENS = {
  a: {
    light: { bg: "#FFFFFF", surface: "#F3F4F5", line: "#D9DBDE", text: "#0B0C0E", muted: "#565A61", accent: "#0B0C0E", onAccent: "#FFFFFF", good: "#0A6B42", bad: "#B3261E", warn: "#6A4400", chart: ["#0B0C0E", "#206DB9", "#B87500", "#8D8B8B", "#610A53"] },
    dark: { bg: "#08090A", surface: "#131518", line: "#2A2D32", text: "#F5F6F7", muted: "#A3A8B0", accent: "#F5F6F7", onAccent: "#08090A", good: "#74DDAE", bad: "#EE7468", warn: "#E8AF50", chart: ["#F5F6F7", "#3999EF", "#DD8F2A", "#B2B3B5", "#A54D91"] },
  },
  b: {
    light: { bg: "#FFFFFF", surface: "#F4F4F4", line: "#D6D6D6", text: "#111111", muted: "#595959", accent: "#111111", onAccent: "#FFFFFF", good: "#0A6B42", bad: "#B3261E", warn: "#6A4400", chart: ["#111111", "#206DB9", "#B87500", "#8D8B8B", "#610A53"] },
    dark: { bg: "#111111", surface: "#1C1C1C", line: "#363636", text: "#F5F5F5", muted: "#B0B0B0", accent: "#F5F5F5", onAccent: "#111111", good: "#74DDAE", bad: "#EE7468", warn: "#E8AF50", chart: ["#F5F5F5", "#3999EF", "#DD8F2A", "#B2B3B5", "#A54D91"] },
  },
  c: {
    light: { bg: "#FFFFFF", surface: "#F2F3F5", line: "#D6D9DF", text: "#0C0E12", muted: "#555B66", accent: "#2757F0", onAccent: "#FFFFFF", good: "#17784F", bad: "#B3261E", warn: "#6A4400", chart: ["#2757F0", "#B87A11", "#109C90", "#7F3523", "#222E45"] },
    dark: { bg: "#0C0E12", surface: "#171A20", line: "#2C313A", text: "#F4F5F7", muted: "#A7ADB8", accent: "#6F9BFF", onAccent: "#0A1226", good: "#8CF7C6", bad: "#F27E6F", warn: "#F6BC50", chart: ["#6F9BFF", "#F3BD42", "#8EECFB", "#B5563A", "#66707F"] },
  },
};
