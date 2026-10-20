import { redirect } from "next/navigation";
export default async function Page({ params }: { params: Promise<{ productId: string }> }) {
  redirect(`/app/products/${encodeURIComponent((await params).productId)}`);
}
