import { describe, expect, it } from "vitest";

import { compactDiscoveryParams } from "./discovery-service";

describe("discovery query serialization", () => {
  it("keeps valid server-side filters and removes empty values", () => {
    expect(compactDiscoveryParams({ q: "buds", category: "", page: 2, minPrice: 1000, color: undefined, sort: "relevance" })).toEqual({ q: "buds", page: 2, minPrice: 1000, sort: "relevance" });
  });
});
