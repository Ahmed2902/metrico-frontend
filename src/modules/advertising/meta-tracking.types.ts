export type MetaTrackingStatus = "EXACT" | "PARTIAL" | "MISSING";

export type MetaTrackingManualConfiguration = {
  mode: "MANUAL";
  urlParameters: string;
  requiredMetaPermission: null;
  parameters: {
    campaign: string;
    adSet: string;
    ad: string;
  };
  note: string;
};

export type MetaTrackingAuditAd = {
  metaAdId: string;
  name: string;
  metaCampaignId: string;
  metaAdSetId: string;
  metaAdAccountId: string;
  configuredStatus: string | null;
  effectiveStatus: string | null;
  trackingStatus: MetaTrackingStatus;
  currentUrlTags: string | null;
  automaticSupported: boolean;
  automaticSkipReason: string | null;
};

export type MetaTrackingAudit = {
  requiredMetaPermissionForAutomaticSetup: "ads_management";
  managementPermissionGranted: boolean;
  manualConfiguration: MetaTrackingManualConfiguration;
  coverage: {
    total: number;
    exact: number;
    partial: number;
    missing: number;
    exactPercent: number;
  };
  ads: MetaTrackingAuditAd[];
};

export type MetaTrackingApplyResultItem = {
  metaAdId: string;
  status: "SKIPPED" | "MANUAL_REQUIRED" | "PLANNED" | "UPDATED" | "FAILED" | string;
  reason?: string;
  currentUrlTags?: string | null;
  nextUrlTags?: string;
  newCreativeId?: string;
  requiresHierarchyResync?: boolean;
  errorCode?: string;
  message?: string;
  manualFallback?: string;
};

export type MetaTrackingApplyResult = {
  mode: "DRY_RUN" | "AUTOMATIC";
  providerReviewMayBeRequired: boolean;
  automaticMutationScope: "tracking parameters only";
  results: MetaTrackingApplyResultItem[];
  manualConfiguration: MetaTrackingManualConfiguration;
};
