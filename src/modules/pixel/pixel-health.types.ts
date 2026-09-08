import type { PixelInstallationStatus } from "./pixel.types";

export type PixelOperationalHealth = {
  checkedAt: string;
  installation: {
    status: PixelInstallationStatus;
    lastEventAt: string | null;
    lastError: string | null;
  };
  collector: {
    acceptedEvents24h: number;
    lastAcceptedEventAt: string | null;
    lastAcceptedEventAgeMs: number | null;
    rejectedBatchesSource: "APPLICATION_LOGS";
  };
  journeyRepair: {
    pending: number;
    oldestQueuedAt: string | null;
    oldestAgeMs: number | null;
  };
  pendingOrderLinks: {
    pending: number;
    oldestPendingAt: string | null;
    oldestAgeMs: number | null;
  };
  behaviorRollup: {
    pendingSessions: number;
    oldestDirtyAt: string | null;
    oldestDirtyAgeMs: number | null;
    lastRolledUpAt: string | null;
    lastRolledUpAgeMs: number | null;
    lastError: string | null;
  };
  attributionRollup: {
    pendingSessions: number;
    oldestDirtyAt: string | null;
    oldestDirtyAgeMs: number | null;
    lastRolledUpAt: string | null;
    lastRolledUpAgeMs: number | null;
    lastError: string | null;
  };
  retention: {
    expiredEventsPendingCleanup: number;
    oldestExpiredEventAt: string | null;
    oldestExpiredEventAgeMs: number | null;
    expiredSessionsPendingCleanup: number;
    oldestExpiredSessionAt: string | null;
    oldestExpiredSessionAgeMs: number | null;
  };
};
