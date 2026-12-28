// Which advertising channels a store can use in reporting.
// TikTok stays available as before (its empty states and connect prompts are part of the product).
// Meta and Google Ads are added as soon as the merchant has connected them, and disappear when they
// are disconnected. This replaces the fixed "TikTok only" review-build scope.
//
// `launchFeatures` in features.ts still decides which *connection cards* exist; this decides which
// channels can be read and selected.
import { isDemoSource } from "@/modules/demo/demo-mode";
import { launchFeatures } from "./features";

export type AdChannelFeatures = { meta: boolean; tiktok: boolean; googleAds: boolean };

type ConnectionLike = { status: string } | null | undefined;
export type AdChannelStore = {
  metaConnection?: ConnectionLike;
  tiktokConnection?: ConnectionLike;
  googleAdsConnection?: ConnectionLike;
};

/** A connection that needs reauthorization still has stored data worth reading. */
const READABLE = new Set(["ACTIVE", "REAUTH_REQUIRED"]);
const isReadable = (connection: ConnectionLike) => Boolean(connection && READABLE.has(connection.status));

/** With nothing connected, only TikTok is offered, as in the review build. */
export const DEFAULT_AD_CHANNELS: AdChannelFeatures = { meta: false, tiktok: launchFeatures.tiktok, googleAds: false };

export function adChannelsFromStore(store: AdChannelStore | null | undefined): AdChannelFeatures {
  if (!store) return DEFAULT_AD_CHANNELS;
  return {
    meta: isReadable(store.metaConnection),
    tiktok: launchFeatures.tiktok || isReadable(store.tiktokConnection),
    googleAds: isReadable(store.googleAdsConnection),
  };
}

export function countAdChannels(channels: AdChannelFeatures) {
  return Number(channels.meta) + Number(channels.tiktok) + Number(channels.googleAds);
}

let current: AdChannelFeatures = DEFAULT_AD_CHANNELS, currentStore: string | null = null;
/** The demo store advertises on every platform, whatever the real store has connected. */
const demo = () => isDemoSource(currentStore);

/** Called by the session provider whenever the selected store or its connections change. */
export function setActiveAdChannels(channels: AdChannelFeatures, storeId: string | null = null) {
  currentStore = storeId;
  if (
    channels.meta !== current.meta ||
    channels.tiktok !== current.tiktok ||
    channels.googleAds !== current.googleAds
  ) {
    current = channels;
  }
}

/**
 * Reads the channels of the selected store at call time, so the plain `.meta` / `.tiktok` / `.googleAds`
 * checks in the analytics layer follow the store instead of a build-time constant.
 */
export const activeAdChannels: Readonly<AdChannelFeatures> = {
  get meta() {
    return demo() || current.meta;
  },
  get tiktok() {
    return demo() || current.tiktok;
  },
  get googleAds() {
    return demo() || current.googleAds;
  },
};
