export type ShopifyPrivacyDataRequestSummary = {
  id: string;
  requestedOrderIds: string[];
  completedAt: string;
  createdAt: string;
};

export type ShopifyPrivacyDataRequest = ShopifyPrivacyDataRequestSummary & {
  exportJson: unknown;
};

export type ShopifyPrivacyDataRequestList = {
  requests: ShopifyPrivacyDataRequestSummary[];
};

export type ShopifyPrivacyDataRequestDetail = {
  request: ShopifyPrivacyDataRequest;
};
