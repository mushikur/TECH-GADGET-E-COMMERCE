import { describe, expect, it } from "vitest";

import { adminProductFormSchema, toProductPayload, type AdminProductFormValues } from "./admin-product-form-schema";

const valid: AdminProductFormValues = {
  name: "Flux Keyboard", slug: "flux-keyboard", sku: "FLUX-KB-01", barcode: "", brand: "64b000000000000000000001", category: "64b000000000000000000002", subcategory: "",
  shortDescription: "Compact and fast.", fullDescription: "", specificationsText: "Layout=75%\nConnectivity=Tri-mode", featuresText: "Hot swappable\nLow latency",
  warrantyMonths: 12, warrantyTerms: "Limited warranty", images: [], basePrice: 12900, salePrice: 11900, costPrice: 7800, stock: 0, weightGrams: "",
  status: "active", featured: true, bestseller: false, newArrival: true, tagsText: "keyboard, wireless", seoTitle: "Flux Keyboard", seoDescription: "Premium keyboard",
  variants: [{ attributesText: "Color=Black\nSwitch=Linear", sku: "FLUX-KB-01-BL", barcode: "", imageAssetIdsText: "", price: 12900, salePrice: 11900, costPrice: 7800, stock: 5, weightGrams: 840, lengthCm: 32, widthCm: 14, heightCm: 3.6, status: "active" }],
};

describe("admin product form schema", () => {
  it("converts BDT to safe minor units and preserves flexible attributes", () => {
    const payload = toProductPayload(valid);
    expect(payload).toMatchObject({ basePrice: 1_290_000, salePrice: 1_190_000, stock: 0 });
    expect(payload.specifications).toEqual([{ name: "Layout", value: "75%" }, { name: "Connectivity", value: "Tri-mode" }]);
    expect(payload.variants[0]).toMatchObject({ price: 1_290_000, attributes: [{ name: "Color", value: "Black" }, { name: "Switch", value: "Linear" }] });
  });

  it("rejects malformed attributes and invalid sale prices", () => {
    const result = adminProductFormSchema.safeParse({ ...valid, salePrice: 14000, variants: [{ ...valid.variants[0]!, attributesText: "Color Black" }] });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.map((issue) => issue.path.join("."))).toEqual(expect.arrayContaining(["salePrice", "variants.0.attributesText"]));
  });
});
