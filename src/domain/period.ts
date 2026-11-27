/** A month index used by the original Tracker ledger: year * 12 + month. */
export function periodFromDate(dateValue: unknown): number | null {
  if (typeof dateValue !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) return null;
  const [year, month, day] = dateValue.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return year * 12 + month - 1;
}

export function currentPeriod(now = new Date()): number {
  return now.getFullYear() * 12 + now.getMonth();
}

export function dateFromPeriod(period: number): { year: number; month: number } {
  if (!Number.isInteger(period)) throw new Error("A month period must be an integer.");
  return { year: Math.floor(period / 12), month: period % 12 };
}
