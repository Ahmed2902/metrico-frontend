/* The three palettes. Every role has a light and a dark value. check.mjs tests contrast and colour-blind separation. */
export const TOKENS = {
  a: {
    light: { bg: "#FFFFFF", surface: "#EFF3F6", line: "#D3DBE2", text: "#0D1217", muted: "#53606C", accent: "#00679E", onAccent: "#FFFFFF", good: "#076039", bad: "#B3261E", warn: "#7A5000", chart: ["#1B8AD0", "#963E0A", "#1C2731", "#A48125", "#7C4A86"] },
    dark: { bg: "#0A0D10", surface: "#141A20", line: "#2A333C", text: "#F1F5F8", muted: "#A6B2BD", accent: "#6BCBFF", onAccent: "#04202F", good: "#8FF0C0", bad: "#F07A6C", warn: "#E3B65C", chart: ["#5AB6F9", "#C46E27", "#516880", "#D6B453", "#D3E1EF"] },
  },
  b: {
    light: { bg: "#FFFFFF", surface: "#F2F2F2", line: "#D0D0D0", text: "#111111", muted: "#595959", accent: "#111111", onAccent: "#FFFFFF", good: "#0A6B42", bad: "#B3261E", warn: "#6A4400", chart: ["#111111", "#206DB9", "#B87500", "#8D8B8B", "#610A53"] },
    dark: { bg: "#101010", surface: "#1B1B1B", line: "#363636", text: "#F5F5F5", muted: "#B0B0B0", accent: "#F5F5F5", onAccent: "#101010", good: "#74DDAE", bad: "#EE7468", warn: "#E8AF50", chart: ["#F5F5F5", "#3999EF", "#DD8F2A", "#B2B3B5", "#A54D91"] },
  },
  c: {
    light: { bg: "#FFFFFF", surface: "#EDF0FA", line: "#CBD3EC", text: "#0E1538", muted: "#535C82", accent: "#2140B0", onAccent: "#FFFFFF", good: "#17784F", bad: "#B3261E", warn: "#6A4400", chart: ["#2849B9", "#B87A11", "#0894A8", "#7F3523", "#222E65"] },
    dark: { bg: "#0B1233", surface: "#151E4A", line: "#2C3870", text: "#F2F4FF", muted: "#B0B9E0", accent: "#A9BBFF", onAccent: "#0B1233", good: "#8CF7C6", bad: "#F27E6F", warn: "#F6BC50", chart: ["#4F74CA", "#F3BD42", "#8EECFB", "#CC704A", "#99A6F0"] },
  },
};
