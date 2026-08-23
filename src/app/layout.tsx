import type { Metadata } from "next";
import "./globals.css";
import "@/modules/landing/landing-cinematic.css";
import "@/modules/landing/landing-clarity.css";
import "@/modules/landing/landing-shopify-dark.css";
import "@/modules/landing/landing-motion-scenes.css";

export const metadata: Metadata = {
  title: "Northstar — Commerce Intelligence for Shopify",
  description:
    "Inventory-aware commerce intelligence that connects Shopify supply with paid demand before the next budget decision.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
