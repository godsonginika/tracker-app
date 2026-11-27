/** Parse Naira or plain numeric input without accepting partial strings. */
export function parseNairaAmount(value: string | number): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const normalized = value.trim().replace(/[₦,\s]/g, "");
  if (!normalized || !/^-?\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}

export function formatNaira(value: number, hide = false): string {
  if (hide) return "₦••••";
  const amount = Number.isFinite(value) ? value : 0;
  return `₦${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 }).format(amount)}`;
}
