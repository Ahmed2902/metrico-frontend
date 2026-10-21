"use client";

import "./product-identity.css";
import { useProductImage } from "@/modules/products/ProductMediaProvider";
import { ProductThumbnail } from "./ProductThumbnail";

export function ProductIdentity({ productId, title, imageUrl }: { productId?: string | null; title: string; imageUrl?: string | null }) {
  const image = useProductImage(imageUrl ? null : productId);
  return <span className="product-identity"><ProductThumbnail src={imageUrl ?? image} title={title} /><span className="product-identity-title">{title}</span></span>;
}
