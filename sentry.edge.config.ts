import * as Sentry from "@sentry/nextjs";
import { sanitizeMonitoringEvent } from "./src/shared/lib/monitoring-privacy";

if (process.env.NODE_ENV === "production" && process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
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
    maxBreadcrumbs: 0,
    beforeSend: sanitizeMonitoringEvent,
  });
}
