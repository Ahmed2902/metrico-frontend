import { storeApi } from "@/shared/lib/store-api";
import type { PixelOperationalHealth } from "./pixel-health.types";

export function getPixelOperationalHealth(storeId: string) {
  return storeApi<PixelOperationalHealth>(storeId, "/pixel/health");
}
