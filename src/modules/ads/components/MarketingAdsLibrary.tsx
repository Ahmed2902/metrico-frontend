"use client";
import Link from "next/link";
import {
  getUnifiedPaidEntities,
  unifiedListKey,
} from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { ReportPanel } from "@/shared/components/merchant/Workspace";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import {
  adProductLinks,
  MarketingAdMedia,
  MarketingHeader,
  MarketingPagination,
  MarketingSearch,
  MarketingState,
  marketingListRequest,
  useMarketingScope,
} from "./MarketingWorkspace";
import { ProductLinkEditor } from "./MarketingProductLinks";
import { spend } from "./MarketingCampaigns";
export function MarketingAdsLibrary(_props: { creativeView?: boolean } = {}) {
  void _props;
  const scope = useMarketingScope();
  const state = scope.params.get("linkState");
  const linkState: "ALL" | "LINKED" | "NEEDS_REVIEW" =
    state === "NEEDS_REVIEW" || state === "LINKED" ? state : "ALL";
  const query = {
    ...marketingListRequest(scope),
    campaignId: scope.params.get("campaignId") || undefined,
    groupId: scope.params.get("groupId") || undefined,
    linkState,
  };
  const resource = useApiResource(
    scope.store ? `ads:${scope.store.id}:${unifiedListKey(query)}` : null,
    () => getUnifiedPaidEntities(scope.store!.id, "ads", query),
  );
  if (!scope.store) return null;
  return (
    <div className="feature-page merchant-page workspace-page">
      <MarketingHeader
        scope={scope}
        title="Ads & destinations"
        description="See each ad’s results and the products or pages it promotes."
        refresh={resource.reload}
        busy={resource.loading}
      />
      <ReportPanel title="Your ads">
        <MarketingSearch scope={scope} placeholder="Search ads">
          <select
            aria-label="Product link filter"
            value={linkState}
            onChange={(e) =>
              scope.update({ linkState: e.target.value, ad: undefined })
            }
          >
            <option value="ALL">All destinations</option>
            <option value="LINKED">Confirmed destinations</option>
            <option value="NEEDS_REVIEW">Needs destination</option>
          </select>
        </MarketingSearch>
        <MarketingState resource={resource} title="Ads" />
        <div className="report-table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>Ad</th>
                <th>Campaign</th>
                <th>Status</th>
                <th>Spend</th>
                <th>Clicks</th>
                <th>Conversions</th>
                <th>ROAS</th>
                <th>Promotes</th>
                <th>Destination</th>
              </tr>
            </thead>
            {resource.data?.items.map((item) => {
              const links = adProductLinks(item);
              const target = item.entity.metadata.confirmedTarget as
                { targetType?: string; landingPageUrl?: string } | undefined;
              const selected = scope.params.get("ad") === item.entity.id;
              return (
                <tbody key={item.entity.id}>
                  <tr>
                    <td>
                      <Link
                        aria-label={item.entity.name}
                        className="ad-identity"
                        href={scope.href(`/app/ads/ads/${item.entity.id}`)}
                      >
                        <MarketingAdMedia item={item} compact />
                        <span>{item.entity.name}</span>
                      </Link>
                    </td>
                    <td>{item.entity.campaign?.name ?? "—"}</td>
                    <td>
                      <StatusBadge
                        status={
                          item.entity.effectiveStatus ??
                          item.entity.status ??
                          "UNKNOWN"
                        }
                      />
                    </td>
                    <td>{spend(item)}</td>
                    <td>{item.current.clicks ?? "—"}</td>
                    <td>{item.current.providerConversions ?? "—"}</td>
                    <td>{formatRatio(item.current.providerRoas)}</td>
                    <td>
                      {target?.targetType === "LANDING_PAGE" ? (
                        <>
                          <strong>Landing page</strong>
                          <small>{target.landingPageUrl}</small>
                        </>
                      ) : links.length ? (
                        <>
                          <small>
                            {links.length > 1
                              ? `${links.length} products`
                              : "Single product"}
                          </small>
                          {links.slice(0, 2).map((link) => (
                            <ProductIdentity
                              key={link.productId}
                              productId={link.productId}
                              title={link.title}
                              imageUrl={link.imageUrl}
                            />
                          ))}
                          {links.length > 2 ? (
                            <small>+{links.length - 2} products</small>
                          ) : null}
                        </>
                      ) : (
                        "Not set"
                      )}
                    </td>
                    <td>
                      <button
                        className="secondary-button"
                        onClick={() =>
                          scope.update({
                            ad: selected ? undefined : item.entity.id,
                          })
                        }
                      >
                        Edit destination
                      </button>
                    </td>
                  </tr>
                  {selected ? (
                    <tr>
                      <td colSpan={9}>
                        <ProductLinkEditor
                          compact
                          key={`${scope.mode}:${item.entity.id}`}
                          item={item}
                          scope={scope}
                          onSaved={resource.reload}
                          next={() => scope.update({ ad: undefined })}
                        />
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              );
            })}
          </table>
          {resource.data && !resource.data.items.length ? (
            <p className="report-empty">
              No ads match this selection. Sync your ad account to import its
              ads.
            </p>
          ) : null}
        </div>
        {resource.data ? (
          <MarketingPagination scope={scope} data={resource.data.pagination} />
        ) : null}
      </ReportPanel>
    </div>
  );
}
