import { Types } from "mongoose";

import {
  AuthSession, CustomerAddress, DeliveryLocation, MediaAsset, Order, Payment, Product, ReturnRequest, Review, Shipment, Wishlist,
} from "../models/index.js";

export const customerOrders = (customerId: string, page: number, limit: number, status?: string) => {
  const filter = { customer: customerId, ...(status ? { status } : {}) };
  return Promise.all([
    Order.find(filter as never).sort({ placedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Order.countDocuments(filter as never),
  ]);
};

export async function customerDashboard(customerId: string) {
  const [orders, activeOrders, deliveredOrders, wishlist, reviews, returns] = await Promise.all([
    Order.countDocuments({ customer: customerId }),
    Order.countDocuments({ customer: customerId, status: { $nin: ["delivered", "cancelled", "returned", "refunded"] } }),
    Order.countDocuments({ customer: customerId, status: "delivered" }),
    Wishlist.findOne({ customer: customerId }).select("products").lean(),
    Review.countDocuments({ customer: customerId }),
    ReturnRequest.countDocuments({ customer: customerId, status: { $nin: ["rejected", "refunded", "cancelled"] } }),
  ]);
  return { orders, activeOrders, deliveredOrders, wishlistItems: wishlist?.products.length ?? 0, reviews, activeReturns: returns };
}

export const customerOrder = (customerId: string, orderNumber: string) => Order.findOne({ customer: customerId, orderNumber }).lean();
export const customerOrderById = (customerId: string, orderId: string) => Order.findOne({ _id: orderId, customer: customerId }).lean();
export const paymentForOrder = (orderId: string | Types.ObjectId) => Payment.findOne({ order: orderId }).sort({ createdAt: -1 }).lean();
export const shipmentForOrder = (orderId: string | Types.ObjectId) => Shipment.findOne({ order: orderId }).lean();
export const paymentsForOrders = (orderIds: Array<string | Types.ObjectId>) => Payment.find({ order: { $in: orderIds } }).sort({ createdAt: -1 }).lean();
export const shipmentsForOrders = (orderIds: Array<string | Types.ObjectId>) => Shipment.find({ order: { $in: orderIds } }).lean();

export const customerWishlist = (customerId: string) => Wishlist.findOne({ customer: customerId });
export const wishlistProducts = (ids: unknown[]) => Product.find({ _id: { $in: ids }, status: "active", deletedAt: null })
  .select("name slug sku images basePrice salePrice stock reservedStock hasVariants brand").populate("brand", "name").lean();
export const accountMedia = (ids: unknown[]) => MediaAsset.find({ _id: { $in: ids }, status: "ready" }).select("publicUrl alt width height kind").lean();

export const customerAddresses = (customerId: string) => CustomerAddress.find({ customer: customerId }).sort({ isDefault: -1, createdAt: -1 }).lean();
export const customerAddress = (customerId: string, id: string) => CustomerAddress.findOne({ _id: id, customer: customerId });
export const activeDeliveryLocation = (id: string) => DeliveryLocation.findOne({ _id: id, active: true }).lean();

export const customerReviews = (customerId: string, page: number, limit: number) => Promise.all([
  Review.find({ customer: customerId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
    .populate("product", "name slug").populate("order", "orderNumber").populate("images", "publicUrl alt width height").lean(),
  Review.countDocuments({ customer: customerId }),
]);
export const customerReview = (customerId: string, id: string) => Review.findOne({ _id: id, customer: customerId });
export const reviewForProduct = (customerId: string, productId: string) => Review.findOne({ customer: customerId, product: productId }).lean();
export const reviewedProductIds = (customerId: string, productIds: Array<string | Types.ObjectId>) => Review.find({ customer: customerId, product: { $in: productIds } }).distinct("product");
export const eligibleReviewOrders = (customerId: string) => Order.find({ customer: customerId, status: "delivered" })
  .select("orderNumber items placedAt").sort({ placedAt: -1 }).lean();

export const customerReturns = (customerId: string, page: number, limit: number) => Promise.all([
  ReturnRequest.find({ customer: customerId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ReturnRequest.countDocuments({ customer: customerId }),
]);
export const customerReturn = (customerId: string, returnNumber: string) => ReturnRequest.findOne({ customer: customerId, returnNumber }).lean();
export const allReturns = (page: number, limit: number, status?: string) => {
  const filter = status ? { status } : {};
  return Promise.all([
    ReturnRequest.find(filter as never).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate("customer", "displayName email phone").lean(),
    ReturnRequest.countDocuments(filter as never),
  ]);
};
export const returnForAdmin = (returnNumber: string) => ReturnRequest.findOne({ returnNumber });

export const customerSessions = (customerId: string) => AuthSession.find({ user: customerId, revokedAt: null, expiresAt: { $gt: new Date() } })
  .select("userAgent lastUsedAt expiresAt createdAt").sort({ lastUsedAt: -1 }).lean();
export const revokeCustomerSession = (customerId: string, sessionId: string) => AuthSession.findOneAndUpdate(
  { _id: sessionId, user: customerId, revokedAt: null }, { $set: { revokedAt: new Date() } }, { returnDocument: "before" },
);
export const revokeOtherCustomerSessions = (customerId: string, currentSessionId: string) => AuthSession.updateMany(
  { user: customerId, _id: { $ne: new Types.ObjectId(currentSessionId) }, revokedAt: null }, { $set: { revokedAt: new Date() } },
);
