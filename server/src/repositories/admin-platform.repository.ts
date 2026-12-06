import { DEFAULT_STORE_NAME } from "@tech-commerce/shared";

import {
  Brand, Category, CmsBlock, Coupon, MediaAsset, Notification, Order, Payment, Product, ProductVariant, ReturnRequest, Review, SiteSettings, User,
} from "../models/index.js";
import type { PipelineStage, Types } from "mongoose";
import { env } from "../config/env.js";
import { Shipment } from "../models/fulfillment.js";
import type { AdminListQuery, MediaAssignmentInput, MediaListQuery, OrderListQuery } from "../validators/admin-platform.validator.js";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const page = (query: AdminListQuery) => ({ skip: (query.page - 1) * query.limit, limit: query.limit });

export async function dashboardSummary() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [products, activeProducts, orders, pendingOrders, customers, pendingReviews, revenue, recentOrders] = await Promise.all([
    Product.countDocuments({ deletedAt: null }), Product.countDocuments({ status: "active", deletedAt: null }), Order.countDocuments(),
    Order.countDocuments({ status: { $in: ["pending", "confirmed", "processing", "ready-to-ship"] } }),
    User.countDocuments({ role: "customer" }), Review.countDocuments({ status: "pending" }),
    Order.aggregate<{ total: number }>([{ $match: { placedAt: { $gte: since }, paymentStatus: "paid" } }, { $group: { _id: null, total: { $sum: "$grandTotal" } } }]),
    Order.find().sort({ placedAt: -1 }).limit(6).select("orderNumber status paymentStatus grandTotal placedAt shippingAddressSnapshot.recipientName").lean(),
  ]);
  return { products, activeProducts, orders, pendingOrders, customers, pendingReviews, revenue30d: revenue[0]?.total ?? 0, recentOrders };
}

export async function globalSearch(term: string) {
  const regex = new RegExp(escapeRegex(term), "i");
  const [products, orders, customers, categories, brands] = await Promise.all([
    Product.find({ deletedAt: null, $or: [{ name: regex }, { sku: regex }] }).limit(5).select("name sku status").lean(),
    Order.find({ orderNumber: regex }).limit(5).select("orderNumber status grandTotal").lean(),
    User.find({ role: "customer", $or: [{ displayName: regex }, { email: regex }, { phone: regex }] }).limit(5).select("displayName email phone status").lean(),
    Category.find({ name: regex }).limit(4).select("name status").lean(), Brand.find({ name: regex }).limit(4).select("name status").lean(),
  ]);
  return { products, orders, customers, categories, brands };
}

export const notificationsFor = (recipient: string) => Notification.find({ recipient }).sort({ createdAt: -1 }).limit(20).lean();
export const notificationFor = (recipient: string, id: string) => Notification.findOne({ _id: id, recipient });

export async function listOrders(query: OrderListQuery) {
  const regex = query.q ? new RegExp(escapeRegex(query.q), "i") : undefined;
  let shipmentOrderIds: unknown[] | undefined;
  if (query.shipmentStatus === "unassigned") shipmentOrderIds = await Shipment.distinct("order");
  else if (query.shipmentStatus) shipmentOrderIds = await Shipment.find({ status: query.shipmentStatus }).distinct("order");
  const filter = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
    ...(query.shipmentStatus === "unassigned" ? { _id: { $nin: shipmentOrderIds } } : query.shipmentStatus ? { _id: { $in: shipmentOrderIds } } : {}),
    ...(regex ? { $or: [
      { orderNumber: regex }, { guestEmailSnapshot: regex }, { "shippingAddressSnapshot.recipientName": regex },
      { "shippingAddressSnapshot.phone": regex }, { "items.productNameSnapshot": regex }, { "items.skuSnapshot": regex },
    ] } : {}),
  };
  const { skip, limit } = page(query);
  const sort = query.sort === "oldest" ? { placedAt: 1 } : query.sort === "total-high" ? { grandTotal: -1, placedAt: -1 } : query.sort === "total-low" ? { grandTotal: 1, placedAt: -1 } : { placedAt: -1 };
  return Promise.all([
    Order.find(filter as never).sort(sort as never).skip(skip).limit(limit).populate("customer", "displayName email phone status").lean(),
    Order.countDocuments(filter as never),
  ]);
}
export const orderForAdmin = (orderNumber: string) => Order.findOne({ orderNumber });
export const orderDetailForAdmin = (orderNumber: string) => Order.findOne({ orderNumber }).populate("customer", "displayName email phone status").lean();
export const paymentsForOrder = (orderId: Types.ObjectId) => Payment.find({ order: orderId }).sort({ createdAt: -1 }).lean();
export const shipmentForOrder = (orderId: Types.ObjectId) => Shipment.findOne({ order: orderId }).lean();
export const shipmentsForOrders = (orderIds: Types.ObjectId[]) => Shipment.find({ order: { $in: orderIds } }).select("order status providerNameSnapshot trackingNumber mode updatedAt").lean();
export const returnsForOrder = (orderId: Types.ObjectId) => ReturnRequest.find({ order: orderId }).sort({ createdAt: -1 }).populate("customer", "displayName email phone").lean();
export const invoiceSettings = () => SiteSettings.findOne({ key: "main" }).populate("logo", "publicUrl alt width height status").lean();

export function listCustomers(query: AdminListQuery) {
  const regex = query.q ? new RegExp(escapeRegex(query.q), "i") : undefined;
  const filter = { role: "customer", ...(query.status ? { status: query.status } : {}), ...(regex ? { $or: [{ displayName: regex }, { email: regex }, { phone: regex }] } : {}) };
  const { skip, limit } = page(query);
  return Promise.all([User.find(filter as never).sort({ createdAt: -1 }).skip(skip).limit(limit).select("displayName email phone status emailVerifiedAt phoneVerifiedAt createdAt notes").lean(), User.countDocuments(filter as never)]);
}
export const customerForAdmin = (id: string) => User.findOne({ _id: id, role: "customer" });

export function listPayments(query: AdminListQuery) {
  const filter = query.status ? { status: query.status } : {};
  const { skip, limit } = page(query);
  return Promise.all([Payment.find(filter as never).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("order", "orderNumber paymentStatus status").lean(), Payment.countDocuments(filter as never)]);
}

export function listCoupons(query: AdminListQuery) {
  const regex = query.q ? new RegExp(escapeRegex(query.q), "i") : undefined;
  const filter = { ...(regex ? { code: regex } : {}), ...(query.status ? { active: query.status === "active" } : {}) };
  const { skip, limit } = page(query);
  return Promise.all([Coupon.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Coupon.countDocuments(filter)]);
}
export const couponForAdmin = (id: string) => Coupon.findById(id);

export function listReviews(query: AdminListQuery) {
  const filter = query.status ? { status: query.status } : {};
  const { skip, limit } = page(query);
  return Promise.all([Review.find(filter as never).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("product", "name sku").populate("customer", "displayName email").lean(), Review.countDocuments(filter as never)]);
}
export const reviewForAdmin = (id: string) => Review.findById(id);

export function listCms(query: AdminListQuery) {
  const filter = query.status ? { status: query.status } : {};
  const { skip, limit } = page(query);
  return Promise.all([CmsBlock.find(filter as never).sort({ sortOrder: 1, createdAt: -1 }).skip(skip).limit(limit).lean(), CmsBlock.countDocuments(filter as never)]);
}
export const cmsForAdmin = (id: string) => CmsBlock.findById(id);

export function listMedia(query: MediaListQuery) {
  const regex = query.q ? new RegExp(escapeRegex(query.q), "i") : undefined;
  const filter = { ...(query.status ? { status: query.status } : {}), ...(query.purpose ? { purpose: query.purpose } : {}), ...(query.kind ? { kind: query.kind } : {}), ...(regex ? { $or: [{ storageKey: regex }, { originalName: regex }, { alt: regex }, { mimeType: regex }] } : {}) };
  const { skip, limit } = page(query);
  return Promise.all([MediaAsset.find(filter as never).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), MediaAsset.countDocuments(filter as never)]);
}
export const mediaForAdmin = (id: string) => MediaAsset.findById(id);
export const readyImageForAdmin = (id: string) => MediaAsset.findOne({ _id: id, kind: "image", status: "ready" }).lean();
export async function cmsReferencesExist(input: { media?: string; category?: string; brand?: string; products?: string[] }) {
  const [media, category, brand, productCount] = await Promise.all([
    input.media ? MediaAsset.exists({ _id: input.media, status: "ready" }) : true,
    input.category ? Category.exists({ _id: input.category }) : true,
    input.brand ? Brand.exists({ _id: input.brand }) : true,
    input.products?.length ? Product.countDocuments({ _id: { $in: input.products }, deletedAt: null }) : 0,
  ]);
  return { media: Boolean(media), category: Boolean(category), brand: Boolean(brand), products: !input.products?.length || productCount === new Set(input.products).size };
}
export async function mediaReferenceCount(id: string) {
  const [products, variants, categories, brands, cms, users, reviews, returns, settings] = await Promise.all([
    Product.countDocuments({ $or: [{ "images.asset": id }, { "videos.asset": id }] }), ProductVariant.countDocuments({ "images.asset": id }),
    Category.countDocuments({ image: id }), Brand.countDocuments({ logo: id }),
    CmsBlock.countDocuments({ media: id }), User.countDocuments({ avatar: id }), Review.countDocuments({ images: id }), ReturnRequest.countDocuments({ images: id }),
    SiteSettings.countDocuments({ $or: [{ logo: id }, { favicon: id }] }),
  ]);
  return products + variants + categories + brands + cms + users + reviews + returns + settings;
}

export async function assignMedia(id: string, alt: string | undefined, input: MediaAssignmentInput) {
  if (input.targetType === "product-gallery") {
    const target = await Product.findOneAndUpdate({ _id: input.targetId, deletedAt: null, "images.asset": { $ne: id } }, { $push: { images: { asset: id, alt, sortOrder: 0 } } }, { returnDocument: "after" });
    return target ? { targetType: input.targetType, targetId: String(target._id) } : null;
  }
  if (input.targetType === "brand-logo") {
    const target = await Brand.findByIdAndUpdate(input.targetId, { $set: { logo: id } }, { returnDocument: "after" });
    return target ? { targetType: input.targetType, targetId: String(target._id) } : null;
  }
  if (input.targetType === "category-image") {
    const target = await Category.findByIdAndUpdate(input.targetId, { $set: { image: id } }, { returnDocument: "after" });
    return target ? { targetType: input.targetType, targetId: String(target._id) } : null;
  }
  if (input.targetType === "homepage-media") {
    const target = await CmsBlock.findByIdAndUpdate(input.targetId, { $set: { media: id } }, { returnDocument: "after" });
    return target ? { targetType: input.targetType, targetId: String(target._id) } : null;
  }
  const settings = await SiteSettings.findOneAndUpdate({ key: "main" }, { $set: { [input.targetType === "site-logo" ? "logo" : "favicon"]: id }, $setOnInsert: { siteName: DEFAULT_STORE_NAME } }, { returnDocument: "after", upsert: true });
  return { targetType: input.targetType, targetId: String(settings._id) };
}

export const settings = () => SiteSettings.findOne({ key: "main" });

type AnalyticsDays = 3 | 7 | 30;
type DateParts = { year: number; month: number; day: number };
type AnalyticsMetrics = {
  totalSales: number; paidRevenue: number; orders: number; productsSold: number; averageOrderValue: number;
  deliveryRevenue: number; discounts: number; cancelledOrders: number; refundedAmount: number;
  grossSales: number; productCost: number; grossProfit: number; profitMargin: number;
};
type DailyAnalytics = { date: string; sales: number; profit: number; orders: number };
type ProductAnalytics = { id: string; name: string; skus: string[]; quantity: number; revenue: number; profit: number };
type PeriodAggregation = { metrics: Partial<AnalyticsMetrics>[]; daily?: DailyAnalytics[]; productPerformance?: ProductAnalytics[]; bestSelling?: ProductAnalytics[]; highestRevenue?: ProductAnalytics[]; highestProfit?: ProductAnalytics[] };

const dateParts = (date: Date, timezone: string): DateParts => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
};
const shiftCalendarDate = (parts: DateParts, days: number): DateParts => {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};
const dateKey = (parts: DateParts) => `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
const zonedMidnight = (parts: DateParts, timezone: string) => {
  const target = Date.UTC(parts.year, parts.month - 1, parts.day);
  let guess = target;
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const values = formatter.formatToParts(new Date(guess));
    const value = (type: Intl.DateTimeFormatPartTypes) => Number(values.find((part) => part.type === type)?.value);
    const represented = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second"));
    guess += target - represented;
  }
  return new Date(guess);
};

export function analyticsPeriodWindow(days: AnalyticsDays, now = new Date(), timezone = env.APP_TIMEZONE) {
  const today = dateParts(now, timezone);
  const currentStartDay = shiftCalendarDate(today, -(days - 1));
  const currentEndDay = shiftCalendarDate(today, 1);
  const previousStartDay = shiftCalendarDate(currentStartDay, -days);
  const labels = Array.from({ length: days }, (_, index) => dateKey(shiftCalendarDate(currentStartDay, index)));
  const previousLabels = Array.from({ length: days }, (_, index) => dateKey(shiftCalendarDate(previousStartDay, index)));
  return {
    timezone, labels, previousLabels,
    current: { start: zonedMidnight(currentStartDay, timezone), end: zonedMidnight(currentEndDay, timezone) },
    previous: { start: zonedMidnight(previousStartDay, timezone), end: zonedMidnight(currentStartDay, timezone) },
  };
}

const recognizedExpression = { $and: [{ $eq: [{ $in: ["$status", ["cancelled", "refunded"]] }, false] }, { $ne: ["$paymentStatus", "refunded"] }] };
const refundedExpression = { $or: [{ $eq: ["$status", "refunded"] }, { $eq: ["$paymentStatus", "refunded"] }] };
const zeroMetrics: AnalyticsMetrics = { totalSales: 0, paidRevenue: 0, orders: 0, productsSold: 0, averageOrderValue: 0, deliveryRevenue: 0, discounts: 0, cancelledOrders: 0, refundedAmount: 0, grossSales: 0, productCost: 0, grossProfit: 0, profitMargin: 0 };

const metricStages = (): PipelineStage[] => [{ $group: {
  _id: null,
  totalSales: { $sum: { $cond: ["$analyticsRecognized", "$grandTotal", 0] } },
  paidRevenue: { $sum: { $cond: [{ $and: ["$analyticsRecognized", { $eq: ["$paymentStatus", "paid"] }] }, "$grandTotal", 0] } },
  orders: { $sum: { $cond: ["$analyticsRecognized", 1, 0] } },
  productsSold: { $sum: { $cond: ["$analyticsRecognized", "$analyticsItemQuantity", 0] } },
  deliveryRevenue: { $sum: { $cond: ["$analyticsRecognized", "$shippingTotal", 0] } },
  discounts: { $sum: { $cond: ["$analyticsRecognized", "$discountTotal", 0] } },
  cancelledOrders: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
  refundedAmount: { $sum: { $cond: ["$analyticsRefunded", "$grandTotal", 0] } },
  grossSales: { $sum: { $cond: ["$analyticsRecognized", "$subtotal", 0] } },
  productCost: { $sum: { $cond: ["$analyticsRecognized", "$analyticsProductCost", 0] } },
  grossProfit: { $sum: { $cond: ["$analyticsRecognized", "$analyticsGrossProfit", 0] } },
} }, { $project: {
  _id: 0, totalSales: 1, paidRevenue: 1, orders: 1, productsSold: 1, deliveryRevenue: 1, discounts: 1, cancelledOrders: 1, refundedAmount: 1, grossSales: 1, productCost: 1, grossProfit: 1,
  averageOrderValue: { $cond: [{ $gt: ["$orders", 0] }, { $round: [{ $divide: ["$totalSales", "$orders"] }, 0] }, 0] },
  profitMargin: { $cond: [{ $gt: [{ $subtract: ["$grossSales", "$discounts"] }, 0] }, { $round: [{ $multiply: [{ $divide: ["$grossProfit", { $subtract: ["$grossSales", "$discounts"] }] }, 100] }, 2] }, 0] },
} }];

const productStages = (sort: Record<string, 1 | -1>, limit: number): PipelineStage[] => [
  { $match: { analyticsRecognized: true } }, { $unwind: "$items" }, { $sort: { placedAt: -1 } },
  { $set: { analyticsItemDiscount: { $cond: [{ $gt: ["$subtotal", 0] }, { $round: [{ $multiply: [{ $divide: ["$items.lineTotal", "$subtotal"] }, "$discountTotal"] }, 0] }, 0] } } },
  { $set: { analyticsItemRevenue: { $subtract: ["$items.lineTotal", "$analyticsItemDiscount"] }, analyticsItemProfit: { $subtract: [{ $subtract: ["$items.lineTotal", "$analyticsItemDiscount"] }, { $multiply: ["$items.costPriceSnapshot", "$items.quantity"] }] } } },
  { $group: { _id: "$items.product", name: { $first: "$items.productNameSnapshot" }, skus: { $addToSet: "$items.skuSnapshot" }, quantity: { $sum: "$items.quantity" }, revenue: { $sum: "$analyticsItemRevenue" }, profit: { $sum: "$analyticsItemProfit" } } },
  { $sort: sort }, { $limit: limit }, { $project: { _id: 0, id: { $toString: "$_id" }, name: 1, skus: 1, quantity: 1, revenue: 1, profit: 1 } },
];

async function aggregatePeriod(start: Date, end: Date, timezone: string, detailed: boolean) {
  const facets: Record<string, PipelineStage[]> = { metrics: metricStages() };
  if (detailed) {
    facets.daily = [{ $group: { _id: { $dateToString: { date: "$placedAt", format: "%Y-%m-%d", timezone } }, sales: { $sum: { $cond: ["$analyticsRecognized", "$grandTotal", 0] } }, profit: { $sum: { $cond: ["$analyticsRecognized", "$analyticsGrossProfit", 0] } }, orders: { $sum: { $cond: ["$analyticsRecognized", 1, 0] } } } }, { $sort: { _id: 1 } }, { $project: { _id: 0, date: "$_id", sales: 1, profit: 1, orders: 1 } }];
    facets.productPerformance = productStages({ revenue: -1, quantity: -1 }, 8);
    facets.bestSelling = productStages({ quantity: -1, revenue: -1 }, 5);
    facets.highestRevenue = productStages({ revenue: -1, quantity: -1 }, 5);
    facets.highestProfit = productStages({ profit: -1, revenue: -1 }, 5);
  }
  const [result] = await Order.aggregate<PeriodAggregation>([
    { $match: { placedAt: { $gte: start, $lt: end } } },
    { $set: {
      analyticsRecognized: recognizedExpression, analyticsRefunded: refundedExpression,
      analyticsItemQuantity: { $sum: "$items.quantity" },
      analyticsProductCost: { $sum: { $map: { input: "$items", as: "item", in: { $multiply: ["$$item.costPriceSnapshot", "$$item.quantity"] } } } },
    } },
    { $set: { analyticsGrossProfit: { $subtract: [{ $subtract: ["$subtotal", "$discountTotal"] }, "$analyticsProductCost"] } } },
    { $facet: facets },
  ] as PipelineStage[]);
  return result ?? { metrics: [] };
}

const percentChange = (current: number, previous: number) => previous === 0 ? (current === 0 ? 0 : null) : Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;

export const analytics = async (daysInput: number) => {
  const days = daysInput as AnalyticsDays;
  const window = analyticsPeriodWindow(days);
  const [currentResult, previousResult] = await Promise.all([
    aggregatePeriod(window.current.start, window.current.end, window.timezone, true),
    aggregatePeriod(window.previous.start, window.previous.end, window.timezone, false),
  ]);
  const current = { ...zeroMetrics, ...(currentResult.metrics[0] ?? {}) };
  const previous = { ...zeroMetrics, ...(previousResult.metrics[0] ?? {}) };
  const dailyMap = new Map((currentResult.daily ?? []).map((entry) => [entry.date, entry]));
  const daily = window.labels.map((date) => dailyMap.get(date) ?? { date, sales: 0, profit: 0, orders: 0 });
  const comparison = Object.fromEntries(Object.keys(zeroMetrics).map((key) => [key, percentChange(current[key as keyof AnalyticsMetrics], previous[key as keyof AnalyticsMetrics])])) as Record<keyof AnalyticsMetrics, number | null>;
  return {
    period: { days, timezone: window.timezone, startDate: window.labels[0], endDate: window.labels.at(-1), previousStartDate: window.previousLabels[0], previousEndDate: window.previousLabels.at(-1) },
    metrics: current, comparison: { previous, changePercent: comparison }, daily,
    productPerformance: currentResult.productPerformance ?? [],
    topProducts: { bestSelling: currentResult.bestSelling ?? [], highestRevenue: currentResult.highestRevenue ?? [], highestProfit: currentResult.highestProfit ?? [] },
    accountingRules: [
      { key: "booked-sales", label: "Booked sales", description: "Pending and unpaid orders, including pending COD and manual payments, count as booked sales until cancelled or refunded." },
      { key: "paid-revenue", label: "Paid revenue", description: "Only orders marked paid contribute to paid revenue. Delivered COD must be marked paid before it is counted here." },
      { key: "cancelled", label: "Cancelled orders", description: "Cancelled orders are excluded from sales, units, cost, and profit; they remain visible in the cancelled-order count." },
      { key: "refunded", label: "Refunds", description: "Fully refunded orders are excluded from sales and profit, and their snapshotted order total is reported as refunded amount." },
      { key: "profit", label: "Gross profit", description: "Gross profit is merchandise subtotal minus discounts and immutable product cost snapshots. Delivery income is reported separately because delivery cost is not stored." },
    ],
  };
};

export { CmsBlock, Coupon, MediaAsset, SiteSettings };
