import { Router } from "express";

import {
  addAddress, addReturn, addReview, addWishlist, addresses, dashboard, editAddress, editReview, eligibleReviews,
  orderDetails, orders, removeAddress, removeOtherSessions, removeSession, removeWishlist, returnDetails, returns,
  reviews, sessions, tracking, wishlist,
} from "../controllers/account.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate-request.js";
import {
  accountListQuerySchema, addressInputSchema, addressUpdateSchema, idParamsSchema, orderNumberParamsSchema,
  productParamsSchema, returnInputSchema, returnNumberParamsSchema, reviewInputSchema, reviewUpdateSchema, sessionParamsSchema,
} from "../validators/account.validator.js";

export const accountRouter = Router();
accountRouter.use(authenticate, authorize("customer"));
accountRouter.get("/dashboard", dashboard);
accountRouter.get("/orders", validateRequest({ query: accountListQuerySchema }), orders);
accountRouter.get("/orders/:orderNumber", validateRequest({ params: orderNumberParamsSchema }), orderDetails);
accountRouter.get("/tracking", tracking);
accountRouter.get("/wishlist", wishlist);
accountRouter.put("/wishlist/:productId", validateRequest({ params: productParamsSchema }), addWishlist);
accountRouter.delete("/wishlist/:productId", validateRequest({ params: productParamsSchema }), removeWishlist);
accountRouter.get("/addresses", addresses);
accountRouter.post("/addresses", validateRequest({ body: addressInputSchema }), addAddress);
accountRouter.patch("/addresses/:id", validateRequest({ params: idParamsSchema, body: addressUpdateSchema }), editAddress);
accountRouter.delete("/addresses/:id", validateRequest({ params: idParamsSchema }), removeAddress);
accountRouter.get("/reviews/eligible", eligibleReviews);
accountRouter.get("/reviews", validateRequest({ query: accountListQuerySchema }), reviews);
accountRouter.post("/reviews", validateRequest({ body: reviewInputSchema }), addReview);
accountRouter.patch("/reviews/:id", validateRequest({ params: idParamsSchema, body: reviewUpdateSchema }), editReview);
accountRouter.get("/returns", validateRequest({ query: accountListQuerySchema }), returns);
accountRouter.get("/returns/:returnNumber", validateRequest({ params: returnNumberParamsSchema }), returnDetails);
accountRouter.post("/returns", validateRequest({ body: returnInputSchema }), addReturn);
accountRouter.get("/security/sessions", sessions);
accountRouter.delete("/security/sessions/others", removeOtherSessions);
accountRouter.delete("/security/sessions/:sessionId", validateRequest({ params: sessionParamsSchema }), removeSession);
