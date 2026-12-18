import { describe, expect, it } from "vitest";

import { adminProductFormSchema, toProductPayload, type AdminProductFormValues } from "./admin-product-form-schema";

const valid: AdminProductFormValues = {
  name: "Flux Keyboard",
  brand: "",
  category: "",
  subcategory: "",
  shortDescription: "Compact and fast.",
  fullDescription: "",
  specifications: [
    { name: "Layout", value: "75%" },
    { name: "Connectivity", value: "Tri-mode" },
  ],
  featuresText: "Hot swappable\nLow latency",
  warrantyMonths: 12,
  warrantyTerms: "Limited warranty",
  images: [],
  basePrice: 12900,
  salePrice: 11900,
  costPrice: 7800,
  stock: 0,
  weightGrams: "",
  status: "active",
  featured: true,
  bestseller: false,
  newArrival: true,
  tagsText: "keyboard, wireless",
  seoTitle: "Flux Keyboard",
  seoDescription: "Premium keyboard",
  variants: [{
    attributes: [
      { name: "Color", value: "Black" },
      { name: "Switch", value: "Linear" },
    ],
    imageAssetIdsText: "",
    price: 12900,
    salePrice: 11900,
    costPrice: 7800,
    stock: 5,
    weightGrams: 840,
    lengthCm: 32,
    widthCm: 14,
    heightCm: 3.6,
    status: "active",
  }],
};

describe("admin product form schema", () => {
  it("converts BDT to safe minor units, allows optional brand/category, and preserves table attributes & specs", () => {
    const payload = toProductPayload(valid);
    expect(payload).toMatchObject({ basePrice: 1_290_000, salePrice: 1_190_000, stock: 0, brand: null, category: null });
    expect(payload.specifications).toEqual([{ name: "Layout", value: "75%" }, { name: "Connectivity", value: "Tri-mode" }]);
    expect(payload.variants[0]).toMatchObject({ price: 1_290_000, attributes: [{ name: "Color", value: "Black" }, { name: "Switch", value: "Linear" }] });
  });

  it("allows empty basePrice and derives from salePrice or variants", () => {
    const fromSale = toProductPayload({ ...valid, basePrice: "", salePrice: 990, variants: [] });
    expect(fromSale).toMatchObject({ basePrice: 99_000, salePrice: undefined });

    const fromVariant = toProductPayload({ ...valid, basePrice: "", salePrice: "" });
    expect(fromVariant).toMatchObject({ basePrice: 1_290_000, salePrice: undefined });

    const emptyAll = toProductPayload({ ...valid, basePrice: "", salePrice: "", costPrice: "", variants: [] });
    expect(emptyAll).toMatchObject({ basePrice: 0, salePrice: undefined, costPrice: 0 });
  });

  it("rejects incomplete attributes and invalid sale prices", () => {
    const result = adminProductFormSchema.safeParse({
      ...valid,
      salePrice: 14000,
      variants: [{ ...valid.variants[0]!, attributes: [{ name: "Color", value: "" }] }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path.join("."))).toEqual(expect.arrayContaining(["salePrice", "variants.0.attributes.0.value"]));
    }
  });
});
