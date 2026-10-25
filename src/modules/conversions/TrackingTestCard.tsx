"use client";

import { useId, useState } from "react";
import { PurchaseCheckoutTest } from "./PurchaseCheckoutTest";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import {
  providerNames,
  testTrackingDestination,
  type AdProvider,
  type Destination,
  type TrackingTestResult,
} from "./conversions.api";
import { checkoutProviders, type TestCodes } from "./checkout-test-routing";

export function TrackingTestCard({
  storeId,
  destinations,
  enabledProviders,
}: {
  storeId: string;
  destinations: Destination[];
  enabledProviders: AdProvider[];
}) {
  const inputId = useId();
  const [codes, setCodes] = useState<TestCodes>({
    META: "",
    TIKTOK: "",
    GOOGLE_ADS: "",
  });
  const [busy, setBusy] = useState<AdProvider | null>(null);
  const [results, setResults] = useState<
    Partial<Record<AdProvider, TrackingTestResult>>
  >({});
  const [errors, setErrors] = useState<Partial<Record<AdProvider, string>>>({});
  async function run(destination: Destination) {
    const provider = destination.provider;
    const google = provider === "GOOGLE_ADS";
    if (busy || (!google && !codes[provider].trim())) return;
    setBusy(provider);
    setErrors((value) => ({ ...value, [provider]: undefined }));
    setResults((value) => ({ ...value, [provider]: undefined }));
    try {
      const result = await testTrackingDestination(
        storeId,
        destination.id,
        google ? undefined : codes[provider].trim(),
      );
      setResults((value) => ({ ...value, [provider]: result }));
    } catch (error) {
      setErrors((value) => ({
        ...value,
        [provider]:
          error instanceof Error
            ? error.message
            : "The test could not finish. Try again.",
      }));
    } finally {
      setBusy(null);
    }
  }
  return (
    <section
      className="merchant-conversion-card mt-5"
      aria-label="All-channel tracking test"
    >
      <div className="merchant-card-heading">
        <div>
          <span>Platform checks</span>
          <h3>Test your ad channels</h3>
          <p>
            Enter the TikTok Test Events code below. Connection checks are
            separate from the paid-source checkout test.
          </p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {checkoutProviders
          .filter((provider) => enabledProviders.includes(provider))
          .map((provider) => {
            const name = providerNames[provider];
            const destination = destinations.find(
              (item) => item.provider === provider && item.status === "ACTIVE",
            );
            const available = enabledProviders.includes(provider);
            const google = provider === "GOOGLE_ADS";
            const result = results[provider];
            return (
              <section
                key={provider}
                aria-label={`${name} tracking test`}
                className="min-w-0"
              >
                <div className="merchant-field">
                  <label htmlFor={`${inputId}-${provider}`}>
                    {google
                      ? "Google Ads validation destination"
                      : `${name} test code`}
                  </label>
                  <input
                    id={`${inputId}-${provider}`}
                    value={
                      google
                        ? destination?.displayName ||
                          destination?.externalId ||
                          "Enable Google Ads purchase sharing first"
                        : codes[provider]
                    }
                    readOnly={google}
                    disabled={!available || (!google && !destination)}
                    maxLength={google ? undefined : 255}
                    autoComplete="off"
                    onChange={(event) => {
                      if (!google) {
                        setCodes((value) => ({
                          ...value,
                          [provider]: event.target.value,
                        }));
                        setResults((value) => ({
                          ...value,
                          [provider]: undefined,
                        }));
                      }
                    }}
                    placeholder="Paste your Test Events code"
                    aria-describedby={`${inputId}-${provider}-help`}
                  />
                  <small id={`${inputId}-${provider}-help`}>
                    {!available
                      ? "This channel is not available in this release."
                      : !destination
                        ? "In Connections, select a pixel for this channel first. Tests can run while live sharing is in preview."
                        : google
                          ? "Uses your configured conversion action. Validation only; no test conversion is uploaded."
                          : `In ${name} Events Manager, open your website tracking source → Test Events and copy the test code.`}
                  </small>
                </div>
                <button
                  className="secondary-button mt-3"
                  disabled={
                    Boolean(busy) ||
                    !available ||
                    !destination ||
                    (!google && !codes[provider].trim())
                  }
                  onClick={() => {
                    if (destination) void run(destination);
                  }}
                >
                  {busy === provider
                    ? "Checking…"
                    : google
                      ? "Validate Google setup"
                      : `Send ${name} test event`}
                </button>
                {errors[provider] ? (
                  <StatePanel
                    tone="error"
                    title={`${name} test needs attention.`}
                    description={errors[provider]}
                  />
                ) : null}
                {result ? (
                  <div className="merchant-inline-notice mt-3" role="status">
                    <strong>
                      {result.status === "VALIDATION_PASSED"
                        ? "Google accepted the validation request."
                        : `${name} accepted the test request.`}
                    </strong>
                    <p>
                      {result.status === "VALIDATION_PASSED"
                        ? "No conversion was uploaded. This checks the request; it does not prove a real purchase was received or attributed."
                        : `Next, find this sample Purchase in ${name} Events Manager → Test Events. That confirms the channel received the sample. A real purchase still needs storefront capture, consent and an eligible Shopify order.`}
                    </p>
                    {result.validationWarningCount > 0 ? (
                      <p>
                        Google returned {result.validationWarningCount}{" "}
                        warning(s). Review the destination in Google Ads before
                        treating the setup as ready.
                      </p>
                    ) : null}
                    <section className="mt-2">
                      <h3 className="cursor-pointer">Test reference</h3>
                      <p className="break-all">{result.testId}</p>
                      {result.providerRequestId ? (
                        <p className="break-all">{result.providerRequestId}</p>
                      ) : null}
                      <p>{new Date(result.checkedAt).toLocaleString()}</p>
                    </section>
                  </div>
                ) : null}
              </section>
            );
          })}
      </div>
      <PurchaseCheckoutTest
        storeId={storeId}
        destinations={destinations}
        codes={codes}
        enabledProviders={enabledProviders}
      />
    </section>
  );
}
