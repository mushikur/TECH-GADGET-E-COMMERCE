import { Router } from "express";

import { healthRouter } from "./health.routes.js";
import { productRouter } from "./product.routes.js";
import { authRouter } from "./auth.routes.js";
import { adminRouter } from "./admin.routes.js";
import { taxonomyRouter } from "./taxonomy.routes.js";
import { cartRouter, checkoutRouter } from "./cart.routes.js";
import { deliveryRouter } from "./delivery.routes.js";
import { paymentRouter } from "./payment.routes.js";
import { courierRouter } from "./courier.routes.js";
import { accountRouter } from "./account.routes.js";
import { storefrontConfigRouter } from "./storefront-config.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/products", productRouter);
apiRouter.use("/catalog", taxonomyRouter);
apiRouter.use("/cart", cartRouter);
apiRouter.use("/checkout", checkoutRouter);
apiRouter.use("/delivery", deliveryRouter);
apiRouter.use("/payments", paymentRouter);
apiRouter.use("/couriers", courierRouter);
apiRouter.use("/account", accountRouter);
apiRouter.use("/storefront", storefrontConfigRouter);

