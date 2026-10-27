import { Brand, Category } from "../models/catalog.js";
import { MediaAsset } from "../models/experience.js";
import { countBrandProducts, countCategoryChildren, countCategoryProducts, findAdminBrands, findAdminCategories, findBrand, findCategory, findPublicCatalogFacets } from "../repositories/taxonomy.repository.js";
import { AppError } from "../utils/app-error.js";
import { paginationMeta } from "../utils/pagination.js";
import type { BrandCreateInput, BrandUpdateInput, CategoryCreateInput, CategoryUpdateInput, TaxonomyListQuery } from "../validators/taxonomy.validator.js";

const serialize = (item: Record<string, unknown> & { _id: unknown; parent?: unknown }) => ({ ...item, id: String(item._id), _id: undefined, ...(item.parent ? { parent: String(item.parent) } : {}) });
const conflict = (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === 11000
  ? new AppError(409, "TAXONOMY_CONFLICT", "That slug is already in use.") : error;

async function validateImage(id: string | null | undefined) {
  if (!id) return;
  if (!await MediaAsset.exists({ _id: id, kind: "image", status: "ready" })) throw new AppError(422, "INVALID_MEDIA_REFERENCE", "The image must exist and be ready.");
}

async function validateParent(parent: string | null | undefined, currentId?: string) {
  if (!parent) return;
  if (parent === currentId) throw new AppError(422, "INVALID_CATEGORY_PARENT", "A category cannot be its own parent.");
  const parentCategory = await Category.findById(parent).select("parent").lean();
  if (!parentCategory) throw new AppError(422, "INVALID_CATEGORY_PARENT", "Parent category was not found.");
  if (parentCategory.parent) throw new AppError(422, "INVALID_CATEGORY_PARENT", "Subcategories cannot contain another level.");
  if (currentId && await Category.exists({ parent: currentId })) throw new AppError(409, "CATEGORY_HAS_CHILDREN", "A category with subcategories cannot become a subcategory.");
}

export async function listCategories(query: TaxonomyListQuery) {
  const { items, total } = await findAdminCategories(query);
  return { items: items.map((item) => serialize(item)), pagination: paginationMeta(total, query.page, query.limit) };
}
export async function listBrands(query: TaxonomyListQuery) {
  const { items, total } = await findAdminBrands(query);
  return { items: items.map((item) => serialize(item)), pagination: paginationMeta(total, query.page, query.limit) };
}

export async function getPublicFacets() {
  const data = await findPublicCatalogFacets();
  const categoryCounts = new Map(data.categoryCounts.map(({ _id, count }) => [String(_id), count]));
  const subcategoryCounts = new Map(data.subcategoryCounts.map(({ _id, count }) => [String(_id), count]));
  const brandCounts = new Map(data.brandCounts.map(({ _id, count }) => [String(_id), count]));
  const roots = data.categories.filter(({ parent }) => !parent);
  const categories = roots.map((category) => ({
    id: String(category._id), name: category.name, slug: category.slug, productCount: categoryCounts.get(String(category._id)) ?? 0,
    subcategories: data.categories.filter(({ parent }) => String(parent ?? "") === String(category._id)).map((child) => ({ id: String(child._id), name: child.name, slug: child.slug, productCount: subcategoryCounts.get(String(child._id)) ?? 0 })),
  }));
  const attributes = { color: [] as string[], storage: [] as string[], ram: [] as string[], capacity: [] as string[] };
  for (const item of data.attributes) attributes[item._id.name as keyof typeof attributes]?.push(item.label);
  return {
    categories,
    brands: data.brands.map((brand) => ({ id: String(brand._id), name: brand.name, slug: brand.slug, productCount: brandCounts.get(String(brand._id)) ?? 0 })),
    priceRange: { min: data.priceRange?.min ?? 0, max: data.priceRange?.max ?? 0 },
    warrantyMonths: data.warrantyValues.filter((value): value is number => typeof value === "number").sort((a, b) => a - b),
    attributes,
  };
}

export async function createCategory(input: CategoryCreateInput) {
  await Promise.all([validateParent(input.parent), validateImage(input.image)]);
  try { const category = new Category(input as Record<string, unknown>); await category.save(); return serialize(category.toObject()); } catch (error) { throw conflict(error); }
}
export async function updateCategory(id: string, input: CategoryUpdateInput) {
  const category = await findCategory(id);
  if (!category) throw new AppError(404, "CATEGORY_NOT_FOUND", "Category was not found.");
  await Promise.all([validateParent(input.parent, id), validateImage(input.image)]);
  Object.assign(category, input);
  try { await category.save(); return serialize(category.toObject()); } catch (error) { throw conflict(error); }
}
export async function deleteCategory(id: string) {
  const category = await findCategory(id);
  if (!category) throw new AppError(404, "CATEGORY_NOT_FOUND", "Category was not found.");
  const [children, products] = await Promise.all([countCategoryChildren(id), countCategoryProducts(id)]);
  if (children || products) throw new AppError(409, "CATEGORY_IN_USE", "Hide this category instead; it is still used by products or subcategories.");
  await category.deleteOne();
  return { id };
}
export async function createBrand(input: BrandCreateInput) {
  await validateImage(input.logo);
  try { const brand = new Brand(input as Record<string, unknown>); await brand.save(); return serialize(brand.toObject()); } catch (error) { throw conflict(error); }
}
export async function updateBrand(id: string, input: BrandUpdateInput) {
  const brand = await findBrand(id);
  if (!brand) throw new AppError(404, "BRAND_NOT_FOUND", "Brand was not found.");
  await validateImage(input.logo);
  Object.assign(brand, input);
  try { await brand.save(); return serialize(brand.toObject()); } catch (error) { throw conflict(error); }
}
export async function deleteBrand(id: string) {
  const brand = await findBrand(id);
  if (!brand) throw new AppError(404, "BRAND_NOT_FOUND", "Brand was not found.");
  if (await countBrandProducts(id)) throw new AppError(409, "BRAND_IN_USE", "Hide this brand instead; it is still used by products.");
  await brand.deleteOne();
  return { id };
}
