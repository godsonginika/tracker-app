import type { LegacyAppState } from "../domain/models";

export const LEGACY_STORAGE_KEY = "money-planner-v3";

export type LegacyReadResult =
  | { ok: true; raw: string; state: LegacyAppState }
  | { ok: false; reason: "missing" | "invalid-json" | "invalid-shape" };

/** Read the current local-first store without mutating or normalising it. */
export function readLegacyState(): LegacyReadResult {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  } catch {
    return { ok: false, reason: "missing" };
  }
  if (raw === null) return { ok: false, reason: "missing" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid-json" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !("salary" in parsed)) {
    return { ok: false, reason: "invalid-shape" };
  }
  return { ok: true, raw, state: parsed as LegacyAppState };
}
