import type { Request, RequestHandler } from "express";

import {
  archiveAdminProduct,
  createAdminProduct,
  duplicateAdminProduct,
  getAdminProduct,
  listAdminProducts,
  restoreAdminProduct,
  setAdminProductEnabled,
  softDeleteAdminProduct,
  updateAdminInventory,
  updateAdminProduct,
} from "../services/admin-product.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type { AdminProductListQuery, CreateAdminProductInput, InventoryUpdateInput, UpdateAdminProductInput } from "../validators/admin-product.validator.js";

const idFrom = (request: Request) => (request.validated?.params as { id: string }).id;

export const list: RequestHandler = async (request, response) => {
  const result = await listAdminProducts(request.validated?.query as AdminProductListQuery);
  sendSuccess(response, result.items, "Admin products retrieved.", { meta: { pagination: result.pagination } });
};
export const get: RequestHandler = async (request, response) => sendSuccess(response, await getAdminProduct(idFrom(request)), "Product retrieved.");
export const create: RequestHandler = async (request, response) => sendSuccess(response, await createAdminProduct(request.validated?.body as CreateAdminProductInput), "Product created.", { status: 201 });
export const update: RequestHandler = async (request, response) => sendSuccess(response, await updateAdminProduct(idFrom(request), request.validated?.body as UpdateAdminProductInput), "Product updated.");
export const archive: RequestHandler = async (request, response) => sendSuccess(response, await archiveAdminProduct(idFrom(request)), "Product archived.");
export const restore: RequestHandler = async (request, response) => sendSuccess(response, await restoreAdminProduct(idFrom(request)), "Product restored as a draft.");
export const enable: RequestHandler = async (request, response) => sendSuccess(response, await setAdminProductEnabled(idFrom(request), true), "Product enabled.");
export const disable: RequestHandler = async (request, response) => sendSuccess(response, await setAdminProductEnabled(idFrom(request), false), "Product disabled.");
export const remove: RequestHandler = async (request, response) => sendSuccess(response, await softDeleteAdminProduct(idFrom(request)), "Product safely deleted.");
export const duplicate: RequestHandler = async (request, response) => sendSuccess(response, await duplicateAdminProduct(idFrom(request)), "Product duplicated.", { status: 201 });
export const inventory: RequestHandler = async (request, response) => sendSuccess(response, await updateAdminInventory(idFrom(request), request.validated?.body as InventoryUpdateInput), "Inventory updated.");
