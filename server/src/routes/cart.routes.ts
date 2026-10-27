import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  checkoutOptions, checkoutQuote, createCartItem, createOrder, deleteCartCoupon, deleteCartItem,
  editCartItem, putCartCoupon, showCart, showOrderConfirmation, showPurchaseOptions, showTracking,
} from "../controllers/cart.controller.js";
import { authenticateOptional } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate-request.js";
import {
  addCartItemSchema, cartItemParamsSchema, checkoutQuoteSchema, confirmationParamsSchema,
  confirmationQuerySchema, couponSchema, placeOrderSchema, purchaseOptionsParamsSchema, trackingSchema, updateCartItemSchema,
} from "../validators/cart.validator.js";

const checkoutRateLimit = rateLimit({ windowMs: 15 * 60 * 1_000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false });

export const cartRouter = Router();
cartRouter.use(authenticateOptional);
cartRouter.get("/", showCart);
cartRouter.get("/purchase-options/:productId", validateRequest({ params: purchaseOptionsParamsSchema }), showPurchaseOptions);
cartRouter.post("/items", validateRequest({ body: addCartItemSchema }), createCartItem);
cartRouter.patch("/items/:itemId", validateRequest({ params: cartItemParamsSchema, body: updateCartItemSchema }), editCartItem);
cartRouter.delete("/items/:itemId", validateRequest({ params: cartItemParamsSchema }), deleteCartItem);
cartRouter.put("/coupon", validateRequest({ body: couponSchema }), putCartCoupon);
cartRouter.delete("/coupon", deleteCartCoupon);

export const checkoutRouter = Router();
checkoutRouter.use(authenticateOptional);
checkoutRouter.get("/options", checkoutOptions);
checkoutRouter.post("/quote", validateRequest({ body: checkoutQuoteSchema }), checkoutQuote);
checkoutRouter.post("/orders", checkoutRateLimit, validateRequest({ body: placeOrderSchema }), createOrder);
checkoutRouter.get("/orders/:orderNumber", validateRequest({ params: confirmationParamsSchema, query: confirmationQuerySchema }), showOrderConfirmation);
checkoutRouter.post("/tracking", checkoutRateLimit, validateRequest({ body: trackingSchema }), showTracking);
