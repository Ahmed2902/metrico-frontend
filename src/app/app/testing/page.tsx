import Link from "next/link";
import { notFound } from "next/navigation";
import { launchFeatures } from "@/shared/config/features";
import { ReviewTestingScreen } from "@/modules/conversions/ReviewTestingScreen";
export default function Page() {
  if (!launchFeatures.reviewTesting) notFound();
  return (
    <>
      <p>
        <Link href="/app/make-meta/testing">
          Test saved Make CAPI connection →
        </Link>
      </p>
      <ReviewTestingScreen />
    </>
  );
}
