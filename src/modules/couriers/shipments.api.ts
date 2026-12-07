import { api } from "@/shared/lib/api";

/* Shipment outcome for an order (backend AHM-209), GET /v1/stores/:storeId/shipments/orders/:orderId. */

export type OrderOutcome = "NO_SHIPMENT" | "IN_PROGRESS" | "DELIVERED" | "PARTIALLY_DELIVERED" | "RETURNED" | "FAILED" | "CANCELLED" | "UNKNOWN";
export type CustomerReturn = "NONE" | "IN_PROGRESS" | "COMPLETED";
export type OrderShipments = { outcome: OrderOutcome; customerReturn: CustomerReturn; shipments: Record<string, unknown>[] };

export const getOrderShipments = (storeId: string, orderId: string) => api<OrderShipments>(`/v1/stores/${storeId}/shipments/orders/${orderId}`);

/** Plain wording for the Orders screen. Confirmed outcomes read Courier-confirmed; an unknown outcome is never shown as a good or bad result. */
export const OUTCOME_LABEL: Record<OrderOutcome, { label: string; tone: "success" | "danger" | "warning" | "neutral" | "info" }> = {
  NO_SHIPMENT: { label: "No shipment yet", tone: "neutral" },
  IN_PROGRESS: { label: "With the courier", tone: "info" },
  DELIVERED: { label: "Delivered · Courier-confirmed", tone: "success" },
  PARTIALLY_DELIVERED: { label: "Partly delivered · Courier-confirmed", tone: "warning" },
  RETURNED: { label: "Returned · Courier-confirmed", tone: "warning" },
  FAILED: { label: "Delivery failed · Courier-confirmed", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  UNKNOWN: { label: "Outcome not known yet", tone: "neutral" },
};
