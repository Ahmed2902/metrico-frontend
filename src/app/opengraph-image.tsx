import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Stride historical commerce and advertising decision intelligence";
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
        background: "#0B0D0C",
        color: "white",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 24, fontWeight: 700, letterSpacing: "6px" }}>
        <div style={{ display: "flex", width: 34, height: 30, position: "relative" }}>
          <div style={{ position: "absolute", left: 0, top: 2, width: 30, height: 11, background: "#0F3D36", transform: "skewX(-28deg)" }} />
          <div style={{ position: "absolute", right: 0, bottom: 2, width: 30, height: 11, background: "#0F3D36", transform: "skewX(-28deg)" }} />
        </div>
        STRIDE
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ maxWidth: 980, fontSize: 82, lineHeight: .94, letterSpacing: "-4px", fontWeight: 700 }}>
          Know what deserves more.
        </div>
        <div style={{ maxWidth: 920, color: "rgba(255,255,255,.64)", fontSize: 27, lineHeight: 1.35 }}>
          Shopify commerce truth and paid-media evidence, turned into explainable historical findings and investigation ideas.
        </div>
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "center", color: "rgba(255,255,255,.52)", fontSize: 18 }}>
        <span>Shopify</span><span>•</span><span>Meta Ads</span><span>•</span><span>Stride Pixel</span><span>•</span><span>Decision intelligence</span>
      </div>
    </div>,
    size,
  );
}
