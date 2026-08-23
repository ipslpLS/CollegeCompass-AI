import { describe, expect, it, vi } from "vitest";

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn().mockResolvedValue([{ address: "93.184.216.34", family: 4 }]),
}));

import { assertSafeSourceUrl } from "@/lib/url-security";

describe("source URL protection", () => {
  it("rejects localhost before attempting a network lookup", async () => {
    await expect(assertSafeSourceUrl("https://localhost/private")).rejects.toThrow("Private or local");
  });

  it("requires HTTPS", async () => {
    await expect(assertSafeSourceUrl("http://example.com")).rejects.toThrow("HTTPS");
  });

  it("does not classify a public hostname as a private IP address", async () => {
    // This checks the classification before DNS lookup; the lookup itself is
    // intentionally mocked because test environments may not have DNS access.
    await expect(assertSafeSourceUrl("https://example.com")).resolves.toBeInstanceOf(URL);
  });
});
