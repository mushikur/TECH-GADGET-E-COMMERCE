import type { Request, RequestHandler, Response } from "express";

import {
  addCartItem, applyCartCoupon, createCartToken, getCart, getCheckoutOptions, getCheckoutQuote,
  getOrderConfirmation, getPurchaseOptions, hashCartToken, placeOrder, removeCartCoupon, removeCartItem, trackOrder, updateCartItem,
} from "../services/cart.service.js";
import { env } from "../config/env.js";
import { sendSuccess } from "../utils/api-response.js";
import type {
  AddCartItemInput, CartItemParams, CheckoutQuoteInput, ConfirmationParams, ConfirmationQuery,
  CouponInput, PlaceOrderInput, PurchaseOptionsParams, TrackingInput, UpdateCartItemInput,
} from "../validators/cart.validator.js";

const cookieName = "tc_cart_session";

function readCookie(request: Request, name: string) {
  for (const entry of request.header("cookie")?.split(";") ?? []) {
    const [key, ...value] = entry.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return undefined;
}

function owner(request: Request, response: Response) {
  let token = readCookie(request, cookieName);
  if (!request.user && !token) {
    token = createCartToken();
    response.cookie(cookieName, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      path: "/api/v1",
      maxAge: 365 * 24 * 60 * 60 * 1_000,
    });
  }
  return { ...(request.user ? { customerId: request.user.id } : {}), ...(token ? { guestTokenHash: hashCartToken(token) } : {}) };
}

export const showCart: RequestHandler = async (request, response) => {
  sendSuccess(response, await getCart(owner(request, response)), "Cart retrieved.");
};

export const createCartItem: RequestHandler = async (request, response) => {
  sendSuccess(response, await addCartItem(owner(request, response), request.validated?.body as AddCartItemInput), "Item added to cart.", { status: 201 });
};

export const showPurchaseOptions: RequestHandler = async (request, response) => {
  const { productId } = request.validated?.params as PurchaseOptionsParams;
  sendSuccess(response, await getPurchaseOptions(productId), "Purchase options retrieved.");
};

export const editCartItem: RequestHandler = async (request, response) => {
  const { itemId } = request.validated?.params as CartItemParams;
  sendSuccess(response, await updateCartItem(owner(request, response), itemId, request.validated?.body as UpdateCartItemInput), "Cart quantity updated.");
};

export const deleteCartItem: RequestHandler = async (request, response) => {
  const { itemId } = request.validated?.params as CartItemParams;
  sendSuccess(response, await removeCartItem(owner(request, response), itemId), "Item removed from cart.");
};

export const putCartCoupon: RequestHandler = async (request, response) => {
  sendSuccess(response, await applyCartCoupon(owner(request, response), (request.validated?.body as CouponInput).code), "Coupon applied.");
};

export const deleteCartCoupon: RequestHandler = async (request, response) => {
  sendSuccess(response, await removeCartCoupon(owner(request, response)), "Coupon removed.");
};

export const checkoutOptions: RequestHandler = async (request, response) => {
  void request;
  sendSuccess(response, await getCheckoutOptions(), "Checkout options retrieved.");
};

export const checkoutQuote: RequestHandler = async (request, response) => {
  sendSuccess(response, await getCheckoutQuote(owner(request, response), request.validated?.body as CheckoutQuoteInput), "Checkout totals calculated.");
};

export const createOrder: RequestHandler = async (request, response) => {
  const result = await placeOrder(owner(request, response), request.validated?.body as PlaceOrderInput);
  sendSuccess(response, result, result.duplicate ? "Existing order retrieved for this checkout request." : "Order placed successfully.", { status: result.duplicate ? 200 : 201 });
};

export const showOrderConfirmation: RequestHandler = async (request, response) => {
  const { orderNumber } = request.validated?.params as ConfirmationParams;
  const { token } = request.validated?.query as ConfirmationQuery;
  sendSuccess(response, await getOrderConfirmation(owner(request, response), orderNumber, token), "Order confirmation retrieved.");
};

export const showTracking: RequestHandler = async (request, response) => {
  const { orderNumber, phone } = request.validated?.body as TrackingInput;
  sendSuccess(response, await trackOrder(orderNumber, phone), "Tracking status retrieved.");
};
