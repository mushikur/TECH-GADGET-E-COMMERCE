import type { RequestHandler } from "express";

import {
  addWishlistProduct, createAddress, createReturn, createReview, deleteAddress, getAccountDashboard, getAccountOrder,
  getReturn, getWishlist, listAccountOrders, listAccountTracking, listAddresses, listAdminReturns, listEligibleReviews,
  listReturns, listReviews, listSecuritySessions, removeWishlistProduct, revokeOtherSessions, revokeSession, updateAddress,
  updateReturnByAdmin, updateReview,
} from "../services/account.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type {
  AccountListQuery, AddressInput, AddressUpdate, AdminReturnUpdate, ReviewInput, ReviewUpdate, ReturnInput,
} from "../validators/account.validator.js";

const customerId = (request: Parameters<RequestHandler>[0]) => request.user!.id;

export const dashboard: RequestHandler = async (request, response) => {
  sendSuccess(response, await getAccountDashboard(customerId(request)), "Account dashboard retrieved.");
};
export const orders: RequestHandler = async (request, response) => {
  sendSuccess(response, await listAccountOrders(customerId(request), request.validated?.query as AccountListQuery), "Orders retrieved.");
};
export const orderDetails: RequestHandler = async (request, response) => {
  sendSuccess(response, await getAccountOrder(customerId(request), (request.validated?.params as { orderNumber: string }).orderNumber), "Order retrieved.");
};
export const tracking: RequestHandler = async (request, response) => {
  sendSuccess(response, await listAccountTracking(customerId(request)), "Tracking retrieved.");
};
export const wishlist: RequestHandler = async (request, response) => {
  sendSuccess(response, await getWishlist(customerId(request)), "Wishlist retrieved.");
};
export const addWishlist: RequestHandler = async (request, response) => {
  sendSuccess(response, await addWishlistProduct(customerId(request), (request.validated?.params as { productId: string }).productId), "Product saved to wishlist.", { status: 201 });
};
export const removeWishlist: RequestHandler = async (request, response) => {
  sendSuccess(response, await removeWishlistProduct(customerId(request), (request.validated?.params as { productId: string }).productId), "Product removed from wishlist.");
};
export const addresses: RequestHandler = async (request, response) => {
  sendSuccess(response, await listAddresses(customerId(request)), "Saved addresses retrieved.");
};
export const addAddress: RequestHandler = async (request, response) => {
  sendSuccess(response, await createAddress(customerId(request), request.validated?.body as AddressInput), "Address saved.", { status: 201 });
};
export const editAddress: RequestHandler = async (request, response) => {
  sendSuccess(response, await updateAddress(customerId(request), (request.validated?.params as { id: string }).id, request.validated?.body as AddressUpdate), "Address updated.");
};
export const removeAddress: RequestHandler = async (request, response) => {
  await deleteAddress(customerId(request), (request.validated?.params as { id: string }).id);
  sendSuccess(response, null, "Address deleted.");
};
export const eligibleReviews: RequestHandler = async (request, response) => {
  sendSuccess(response, await listEligibleReviews(customerId(request)), "Review eligibility retrieved.");
};
export const reviews: RequestHandler = async (request, response) => {
  sendSuccess(response, await listReviews(customerId(request), request.validated?.query as AccountListQuery), "Reviews retrieved.");
};
export const addReview: RequestHandler = async (request, response) => {
  sendSuccess(response, await createReview(customerId(request), request.validated?.body as ReviewInput), "Review submitted for moderation.", { status: 201 });
};
export const editReview: RequestHandler = async (request, response) => {
  sendSuccess(response, await updateReview(customerId(request), (request.validated?.params as { id: string }).id, request.validated?.body as ReviewUpdate), "Review updated and resubmitted.");
};
export const returns: RequestHandler = async (request, response) => {
  sendSuccess(response, await listReturns(customerId(request), request.validated?.query as AccountListQuery), "Return requests retrieved.");
};
export const returnDetails: RequestHandler = async (request, response) => {
  sendSuccess(response, await getReturn(customerId(request), (request.validated?.params as { returnNumber: string }).returnNumber), "Return request retrieved.");
};
export const addReturn: RequestHandler = async (request, response) => {
  sendSuccess(response, await createReturn(customerId(request), request.validated?.body as ReturnInput), "Return request submitted.", { status: 201 });
};
export const sessions: RequestHandler = async (request, response) => {
  sendSuccess(response, await listSecuritySessions(customerId(request), request.user!.sessionId), "Security sessions retrieved.");
};
export const removeSession: RequestHandler = async (request, response) => {
  await revokeSession(customerId(request), request.user!.sessionId, (request.validated?.params as { sessionId: string }).sessionId);
  sendSuccess(response, null, "Session revoked.");
};
export const removeOtherSessions: RequestHandler = async (request, response) => {
  sendSuccess(response, await revokeOtherSessions(customerId(request), request.user!.sessionId), "Other sessions revoked.");
};

export const adminReturns: RequestHandler = async (request, response) => {
  sendSuccess(response, await listAdminReturns(request.validated?.query as AccountListQuery), "Return requests retrieved.");
};
export const adminEditReturn: RequestHandler = async (request, response) => {
  sendSuccess(response, await updateReturnByAdmin(request.user!.id, (request.validated?.params as { returnNumber: string }).returnNumber, request.validated?.body as AdminReturnUpdate), "Return request updated.");
};
