import { ImageResponse } from "next/og";

export const alt = "Stride Shopify commerce and advertising intelligence";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "58px 64px", background: "#FAFAF8", color: "#202124", fontFamily: "Arial, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 24, fontWeight: 700, letterSpacing: "6px" }}>
        <div style={{ display: "flex", width: 34, height: 30, position: "relative" }}>
          <div style={{ position: "absolute", left: 0, top: 2, width: 30, height: 11, background: "#202124", transform: "skewX(-28deg)" }} />
          <div style={{ position: "absolute", right: 0, bottom: 2, width: 30, height: 11, background: "#202124", transform: "skewX(-28deg)" }} />
        </div>
        STRIDE
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ maxWidth: 1000, fontSize: 80, lineHeight: .95, letterSpacing: "-4px", fontWeight: 700 }}>Know what to promote. Know what to fix.</div>
        <div style={{ maxWidth: 900, color: "#595D64", fontSize: 27, lineHeight: 1.35 }}>Connect Shopify and your ad channels. Review products, campaigns, creatives, and what deserves attention next.</div>
      </div>
      <div style={{ display: "flex", gap: 14, alignItems: "center", color: "#767A81", fontSize: 17 }}>
        <span>Shopify</span><span>•</span><span>Meta Ads</span><span>•</span><span>TikTok Ads</span><span>•</span><span>Google Ads</span>
      </div>
    </div>,
    size,
  );
}
