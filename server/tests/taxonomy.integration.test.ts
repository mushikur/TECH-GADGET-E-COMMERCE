import { randomUUID } from "node:crypto";

import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { Brand, Category, Product, User } from "../src/models/index.js";
import { hashPassword } from "../src/utils/password.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
}
const integration = uri ? describe : describe.skip;

integration("category, subcategory, and brand management", () => {
  const suffix = randomUUID().slice(0, 8);
  const app = createApp();
  let token = "";
  let rootId = "";
  let childId = "";
  let brandId = "";

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.init(), Category.init(), Brand.init(), Product.init()]);
    const email = `taxonomy-${suffix}@example.test`;
    await User.create({ displayName: "Taxonomy Manager", email, passwordHash: await hashPassword("TaxonomySecure123"), role: "product-manager", passwordChangedAt: new Date() });
    token = (await request(app).post("/api/v1/auth/admin/login").send({ email, password: "TaxonomySecure123" }).expect(200)).body.data.accessToken as string;
  });
  afterAll(async () => { await mongoose.disconnect(); });

  it("creates a main category, subcategory, and brand", async () => {
    rootId = (await request(app).post("/api/v1/admin/taxonomy/categories").set("Authorization", `Bearer ${token}`).send({ name: "Mobile", slug: `mobile-${suffix}`, sortOrder: 1, status: "active" }).expect(201)).body.data.id as string;
    childId = (await request(app).post("/api/v1/admin/taxonomy/categories").set("Authorization", `Bearer ${token}`).send({ name: "Smartphones", slug: `smartphones-${suffix}`, parent: rootId, sortOrder: 1, status: "active" }).expect(201)).body.data.id as string;
    brandId = (await request(app).post("/api/v1/admin/taxonomy/brands").set("Authorization", `Bearer ${token}`).send({ name: "Nova Mobile", slug: `nova-mobile-${suffix}`, status: "active" }).expect(201)).body.data.id as string;
    const categories = await request(app).get("/api/v1/admin/taxonomy/categories?limit=100&parent=all").set("Authorization", `Bearer ${token}`).expect(200);
    expect(categories.body.data).toEqual(expect.arrayContaining([expect.objectContaining({ id: rootId }), expect.objectContaining({ id: childId, parent: rootId })]));
  });

  it("rejects a third hierarchy level and duplicate slugs", async () => {
    expect((await request(app).post("/api/v1/admin/taxonomy/categories").set("Authorization", `Bearer ${token}`).send({ name: "Nested", slug: `nested-${suffix}`, parent: childId, status: "active" }).expect(422)).body.error.code).toBe("INVALID_CATEGORY_PARENT");
    expect((await request(app).post("/api/v1/admin/taxonomy/brands").set("Authorization", `Bearer ${token}`).send({ name: "Duplicate", slug: `nova-mobile-${suffix}`, status: "active" }).expect(409)).body.error.code).toBe("TAXONOMY_CONFLICT");
  });

  it("exposes public facets and protects referenced taxonomy deletion", async () => {
    await Product.create({ name: "Facet Phone", slug: `facet-phone-${suffix}`, sku: `FACET-${suffix}`.toUpperCase(), brand: brandId, category: rootId, subcategory: childId, basePrice: 1000, salePrice: 800, costPrice: 500, stock: 2, status: "active", warranty: { durationMonths: 12 } });
    const facets = await request(app).get("/api/v1/catalog/facets").expect(200);
    expect(facets.body.data.categories).toEqual(expect.arrayContaining([expect.objectContaining({ id: rootId, subcategories: expect.arrayContaining([expect.objectContaining({ id: childId })]) })]));
    expect((await request(app).delete(`/api/v1/admin/taxonomy/categories/${rootId}`).set("Authorization", `Bearer ${token}`).expect(409)).body.error.code).toBe("CATEGORY_IN_USE");
    expect((await request(app).delete(`/api/v1/admin/taxonomy/brands/${brandId}`).set("Authorization", `Bearer ${token}`).expect(409)).body.error.code).toBe("BRAND_IN_USE");
    expect((await request(app).patch(`/api/v1/admin/taxonomy/brands/${brandId}`).set("Authorization", `Bearer ${token}`).send({ status: "hidden" }).expect(200)).body.data.status).toBe("hidden");
  });
});
