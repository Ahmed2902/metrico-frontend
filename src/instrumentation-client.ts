import * as Sentry from "@sentry/nextjs";
import { sanitizeMonitoringEvent } from "@/shared/lib/monitoring-privacy";

if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: "production",
    dataCollection: {
      userInfo: false, cookies: false, httpHeaders: false, httpBodies: [],
      urlQueryParams: false, graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false }, databaseQueryData: false,
      queues: false, stackFrameVariables: false, frameContextLines: 0,
    },
    beforeSendLog: () => null,
    beforeSendMetric: () => null,
    tracePropagationTargets: [],
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    maxBreadcrumbs: 0,
    integrations: (defaults) => defaults.filter((integration) =>
      !["Breadcrumbs", "BrowserSession", "HttpContext", "LinkedErrors"].includes(integration.name)),
    beforeSend: sanitizeMonitoringEvent,
  });
}
