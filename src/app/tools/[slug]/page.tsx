import { notFound } from "next/navigation";
import { CalculatorPage } from "@/modules/marketing-site/CalculatorPage";
import { calculators, findCalculator } from "@/modules/marketing-site/calculators";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export function generateStaticParams() { return calculators.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const calculator = findCalculator(slug); if (!calculator) return {}; return buildPublicMetadata({ title: calculator.title, description: calculator.description, path: `/tools/${slug}`, keywords: [calculator.title, "Shopify calculator", "ecommerce calculator"] }); }
export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const calculator = findCalculator(slug); if (!calculator) notFound(); return <CalculatorPage calculator={calculator} />; }
