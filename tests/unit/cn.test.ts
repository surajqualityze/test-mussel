import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn()", () => {
  it("keeps a type-scale token and a colour token together", () => {
    expect(cn("text-adm-body", "text-fg-muted")).toBe("text-adm-body text-fg-muted");
  });

  it("lets a later size win over an earlier one", () => {
    expect(cn("text-adm-body", "text-app-title")).toBe("text-app-title");
  });
});
