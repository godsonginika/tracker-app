import { describe, expect, it } from "vitest";
import { suggestPlaceIcon, PLACE_ICONS } from "./PlaceIcon";

describe("suggestPlaceIcon", () => {
  it("suggests a fitting icon from the name", () => {
    expect(suggestPlaceIcon("PiggyVest")).toBe("piggy");
    expect(suggestPlaceIcon("Risevest")).toBe("chart");
    expect(suggestPlaceIcon("Opay wallet")).toBe("wallet");
    expect(suggestPlaceIcon("Safelock")).toBe("lock");
    expect(suggestPlaceIcon("Access Bank")).toBe("bank");
    expect(suggestPlaceIcon("")).toBe("bank");
    expect(PLACE_ICONS).toContain(suggestPlaceIcon("Cash under the mattress"));
  });
});
