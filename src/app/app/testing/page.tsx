import { notFound } from "next/navigation";
import { launchFeatures } from "@/shared/config/features";
import { ReviewTestingScreen } from "@/modules/conversions/ReviewTestingScreen";

export default function TestingPage() {
  if (!launchFeatures.reviewTesting) notFound();
  return <ReviewTestingScreen />;
}
