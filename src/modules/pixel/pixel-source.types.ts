export type PixelEntitySourceBreakdown = {
  window: { current: { from: string; to: string } };
  dimension: "PRODUCT" | "COLLECTION";
  entityId: string;
  methodology: "FIRST_TOUCH_SOURCE_AMONG_SESSIONS_WITH_ENTITY_INTERACTION";
  items: Array<{ source: string; sessions: number }>;
};
