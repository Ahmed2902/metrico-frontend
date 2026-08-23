import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Northstar commerce intelligence for paid growth";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "58px 64px",
        background: "#0b0b0c",
        color: "white",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 700 }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 30 }}>
          <div style={{ width: 5, height: 13, background: "white" }} />
          <div style={{ width: 5, height: 29, background: "white" }} />
          <div style={{ width: 5, height: 20, background: "white" }} />
        </div>
        Northstar
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ maxWidth: 980, fontSize: 82, lineHeight: .94, letterSpacing: "-4px", fontWeight: 700 }}>
          Know where your next ad dollar should go.
        </div>
        <div style={{ maxWidth: 920, color: "rgba(255,255,255,.62)", fontSize: 27, lineHeight: 1.35 }}>
          Shopify operating truth, paid-acquisition context, campaign and creative intelligence, and inventory-aware decisions in one workspace.
        </div>
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "center", color: "rgba(255,255,255,.52)", fontSize: 18 }}>
        <span>Shopify</span><span>•</span><span>Meta Ads</span><span>•</span><span>TikTok Ads</span><span>•</span><span>Read-only by default</span>
      </div>
    </div>,
    size,
  );
}
