import { describe, expect, it } from "vitest";
import { money, sentimentTone, tierFor } from "./format";

describe("format", () => {
  it("formats money in any currency without decimals", () => {
    expect(money(1234.6)).toBe("$1,235");
    expect(money(1500, "EUR")).toBe("€1,500");
    expect(money(2000, "CAD")).toBe("$2,000");
  });

  it("maps scores to tiers at the documented boundaries", () => {
    expect(tierFor(3.99)).toBe("Low");
    expect(tierFor(4)).toBe("Medium");
    expect(tierFor(7.49)).toBe("Medium");
    expect(tierFor(7.5)).toBe("High");
  });

  it("labels sentiment", () => {
    expect(sentimentTone(null).label).toBe("Silent");
    expect(sentimentTone(0.4).label).toBe("Positive");
    expect(sentimentTone(-0.4).label).toBe("Tense");
    expect(sentimentTone(0).label).toBe("Neutral");
  });
});
