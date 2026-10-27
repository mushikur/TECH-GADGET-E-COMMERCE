import type { Request, RequestHandler } from "express";

import * as service from "../services/admin-platform.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type { AdminListQuery, AnalyticsQuery, CmsInput, CouponInput, MediaAssignmentInput, MediaInput, MediaListQuery, MediaUploadInput, OrderListQuery } from "../validators/admin-platform.validator.js";

const id = (request: Request) => (request.validated?.params as { id: string }).id;
const query = (request: Request) => request.validated?.query as AdminListQuery;
const paged = async (response: Parameters<RequestHandler>[1], result: { items: unknown[]; pagination: unknown }, message: string) => sendSuccess(response, result.items, message, { meta: { pagination: result.pagination } });

export const dashboard: RequestHandler = async (_request, response) => sendSuccess(response, await service.dashboard(), "Admin dashboard retrieved.");
export const search: RequestHandler = async (request, response) => sendSuccess(response, await service.search(String(request.query.q ?? "").trim()), "Admin search results retrieved.");
export const notifications: RequestHandler = async (request, response) => sendSuccess(response, await service.notifications(request.user!.id), "Notifications retrieved.");
export const readNotification: RequestHandler = async (request, response) => sendSuccess(response, await service.readNotification(request.user!.id, id(request)), "Notification marked as read.");

export const orders: RequestHandler = async (request, response) => paged(response, await service.orders(request.validated?.query as OrderListQuery), "Orders retrieved.");
export const order: RequestHandler = async (request, response) => sendSuccess(response, await service.orderDetail((request.validated?.params as { orderNumber: string }).orderNumber), "Order retrieved.");
export const updateOrder: RequestHandler = async (request, response) => {
  const input = request.validated?.body as { status: string; note?: string };
  sendSuccess(response, await service.updateOrder((request.validated?.params as { orderNumber: string }).orderNumber, input.status, request.user!.id, input.note), "Order status updated.");
};
export const cancelOrder: RequestHandler = async (request, response) => sendSuccess(response, await service.cancelOrder((request.validated?.params as { orderNumber: string }).orderNumber, request.user!.id, (request.validated?.body as { reason: string }).reason), "Order cancelled and stock restored.");
export const customers: RequestHandler = async (request, response) => paged(response, await service.customers(query(request)), "Customers retrieved.");
export const updateCustomer: RequestHandler = async (request, response) => sendSuccess(response, await service.updateCustomer(id(request), request.validated?.body as Parameters<typeof service.updateCustomer>[1]), "Customer updated.");
export const payments: RequestHandler = async (request, response) => paged(response, await service.payments(query(request)), "Payments retrieved.");

export const coupons: RequestHandler = async (request, response) => paged(response, await service.coupons(query(request)), "Coupons retrieved.");
export const createCoupon: RequestHandler = async (request, response) => sendSuccess(response, await service.createCoupon(request.validated?.body as CouponInput), "Coupon created.", { status: 201 });
export const updateCoupon: RequestHandler = async (request, response) => sendSuccess(response, await service.updateCoupon(id(request), request.validated?.body as Partial<CouponInput>), "Coupon updated.");
export const deleteCoupon: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteCoupon(id(request)), "Coupon safely removed.");

export const reviews: RequestHandler = async (request, response) => paged(response, await service.reviews(query(request)), "Reviews retrieved.");
export const updateReview: RequestHandler = async (request, response) => sendSuccess(response, await service.updateReview(id(request), (request.validated?.body as { status: "pending" | "approved" | "rejected" }).status), "Review updated.");
export const deleteReview: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteReview(id(request)), "Review deleted.");

export const homepage: RequestHandler = async (request, response) => paged(response, await service.homepage(query(request)), "Homepage content retrieved.");
export const createHomepage: RequestHandler = async (request, response) => sendSuccess(response, await service.createHomepageBlock(request.validated?.body as CmsInput), "Homepage block created.", { status: 201 });
export const updateHomepage: RequestHandler = async (request, response) => sendSuccess(response, await service.updateHomepageBlock(id(request), request.validated?.body as Partial<CmsInput>), "Homepage block updated.");
export const deleteHomepage: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteHomepageBlock(id(request)), "Homepage block deleted.");

export const media: RequestHandler = async (request, response) => paged(response, await service.media(request.validated?.query as MediaListQuery), "Media retrieved.");
export const createMedia: RequestHandler = async (request, response) => sendSuccess(response, await service.createMedia(request.validated?.body as MediaInput), "Media registered.", { status: 201 });
export const uploadMedia: RequestHandler = async (request, response) => sendSuccess(response, await service.uploadMedia(request.file!, request.validated?.body as MediaUploadInput, request.user!.id), "Media uploaded and optimized.", { status: 201 });
export const replaceMedia: RequestHandler = async (request, response) => sendSuccess(response, await service.replaceMedia(id(request), request.file!, request.validated?.body as MediaUploadInput), "Media replaced without breaking references.");
export const updateMedia: RequestHandler = async (request, response) => sendSuccess(response, await service.updateMedia(id(request), request.validated?.body as Partial<MediaInput>), "Media updated.");
export const assignMedia: RequestHandler = async (request, response) => sendSuccess(response, await service.assignMedia(id(request), request.validated?.body as MediaAssignmentInput), "Media assigned.");
export const deleteMedia: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteMedia(id(request)), "Media deleted.");

export const settings: RequestHandler = async (_request, response) => sendSuccess(response, await service.getSettings(), "Settings retrieved.");
export const updateSettings: RequestHandler = async (request, response) => sendSuccess(response, await service.updateSettings(request.validated?.body as Parameters<typeof service.updateSettings>[0]), "Settings updated.");
export const updateTheme: RequestHandler = async (request, response) => sendSuccess(response, await service.updateTheme(request.validated?.body as Record<string, unknown>), "Theme updated.");
export const analytics: RequestHandler = async (request, response) => sendSuccess(response, await service.analytics(request.validated?.query as AnalyticsQuery), "Analytics retrieved.");
