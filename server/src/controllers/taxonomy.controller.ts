import type { Request, RequestHandler } from "express";

import * as service from "../services/taxonomy.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type { BrandCreateInput, BrandUpdateInput, CategoryCreateInput, CategoryUpdateInput, TaxonomyListQuery } from "../validators/taxonomy.validator.js";

const idFrom = (request: Request) => (request.validated?.params as { id: string }).id;
export const facets: RequestHandler = async (_request, response) => sendSuccess(response, await service.getPublicFacets(), "Catalog filters retrieved.");
export const categories: RequestHandler = async (request, response) => { const result = await service.listCategories(request.validated?.query as TaxonomyListQuery); sendSuccess(response, result.items, "Categories retrieved.", { meta: { pagination: result.pagination } }); };
export const brands: RequestHandler = async (request, response) => { const result = await service.listBrands(request.validated?.query as TaxonomyListQuery); sendSuccess(response, result.items, "Brands retrieved.", { meta: { pagination: result.pagination } }); };
export const createCategory: RequestHandler = async (request, response) => sendSuccess(response, await service.createCategory(request.validated?.body as CategoryCreateInput), "Category created.", { status: 201 });
export const updateCategory: RequestHandler = async (request, response) => sendSuccess(response, await service.updateCategory(idFrom(request), request.validated?.body as CategoryUpdateInput), "Category updated.");
export const deleteCategory: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteCategory(idFrom(request)), "Category deleted.");
export const createBrand: RequestHandler = async (request, response) => sendSuccess(response, await service.createBrand(request.validated?.body as BrandCreateInput), "Brand created.", { status: 201 });
export const updateBrand: RequestHandler = async (request, response) => sendSuccess(response, await service.updateBrand(idFrom(request), request.validated?.body as BrandUpdateInput), "Brand updated.");
export const deleteBrand: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteBrand(idFrom(request)), "Brand deleted.");
