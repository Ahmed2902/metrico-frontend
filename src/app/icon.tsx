import { ImageResponse } from "next/og";
import { headers } from "next/headers";
import blackLogo from "../../brandimages/black and white/black logo.png";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const logoUrl = new URL(blackLogo.src, `${protocol}://${host}`).toString();

  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: "#ffffff",
          display: "flex",
          height: "100%",
          justifyContent: "center",
          width: "100%",
        }}
      >
        <img alt="" height="64" src={logoUrl} width="64" />
      </div>
    ),
    size,
  );
}
