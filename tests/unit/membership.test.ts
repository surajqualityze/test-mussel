import { describe, expect, it } from "vitest";
import { formatPlanPrice, monthlyEquivalent, plans } from "@/content/site/membership";

describe("plan price display (PUBLIC-WEBSITE §3 row 12)", () => {
  it.each([
    [null, "Ask at reception"],
    [4000, "₹4,000"],
    [15000, "₹15,000"],
    [120000, "₹1,20,000"],
  ])("formats %s as %s", (price, expected) => {
    expect(formatPlanPrice(price)).toBe(expected);
  });

  it.each([
    [{ price: 4000, durationMonths: 3 }, "₹1,333/month"],
    [{ price: 1500, durationMonths: 1 }, null],
    [{ price: null, durationMonths: 12 }, null],
  ])("monthly equivalent of %o is %s", (plan, expected) => {
    expect(monthlyEquivalent(plan)).toBe(expected);
  });

  it("publishes no invented prices or highlight until the owner supplies them (Q-02)", () => {
    for (const p of plans) {
      expect(p.price).toBeNull();
      expect(p.highlighted).toBe(false);
      expect(p.isPlaceholder).toBe(true);
    }
  });
});
