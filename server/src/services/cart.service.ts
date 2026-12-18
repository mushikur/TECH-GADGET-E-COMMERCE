import { createHash, createHmac, randomBytes } from "node:crypto";
import { checkoutDeliveryAreas, districtSearchTerms, findBangladeshDistrict, isDhakaDistrictRule, normalizeBangladeshRegion, type CheckoutDeliveryArea } from "@tech-commerce/shared";
import mongoose, { Types, type ClientSession } from "mongoose";

import { Product, ProductVariant, InventoryMovement } from "../models/catalog.js";
import { Cart, Order } from "../models/commerce.js";
import { Coupon } from "../models/experience.js";
import { Payment } from "../models/fulfillment.js";
import {
  createCart, findCartMedia, findCartProducts, findCartVariants, findCheckoutSettings, findCoupon,
  findCouponByCode, findCustomerCart, findDeliveryLocation, findDeliveryLocationsByDistrict, findDeliveryRules, findGuestCart,
  findOrderByIdempotencyKey, findOrderForConfirmation, findPaymentForOrder, findShipmentForOrder,
  type CartOwner,
} from "../repositories/cart.repository.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import type { AddCartItemInput, CheckoutLocationInput, CheckoutQuoteInput, PlaceOrderInput, UpdateCartItemInput } from "../validators/cart.validator.js";

type CartDocument = NonNullable<Awaited<ReturnType<typeof findCustomerCart>>>;
interface MediaReference { asset: unknown; alt?: string | null; sortOrder?: number }
interface CatalogProduct {
  _id: Types.ObjectId; name: string; sku: string; category: Types.ObjectId; status: string; deletedAt?: Date;
  basePrice: number; salePrice?: number; costPrice: number; stock: number; reservedStock: number; hasVariants: boolean;
  weightGrams?: number;
  warranty?: { durationMonths?: number; terms?: string };
  images: MediaReference[];
}
interface CatalogVariant {
  _id: Types.ObjectId; product: Types.ObjectId; sku: string; status: string; price: number; salePrice?: number;
  costPrice: number; stock: number; reservedStock: number; attributes: Array<{ name: string; value: string }>;
  images: MediaReference[]; weightGrams?: number;
}
interface ResolvedLine {
  id: string; productId: string; variantId?: string; productName: string; sku: string;
  attributes: Array<{ name: string; value: string }>; quantity: number; unitPrice: number; costPrice: number;
  lineTotal: number; availableStock: number; available: boolean; issue?: string; categoryId?: string;
  weightGrams?: number;
  image?: { url: string; alt: string; width?: number; height?: number };
  product?: CatalogProduct; variant?: CatalogVariant;
}
interface ResolvedCart {
  cart: CartDocument; lines: ResolvedLine[]; subtotal: number; discount: number;
  coupon?: { id: string; code: string; valid: boolean; message?: string };
}
interface PaymentMethodConfiguration {
  code: "cash-on-delivery" | "bkash" | "nagad" | "sslcommerz" | "other-gateway";
  label: string; kind: "cash-on-delivery" | "manual-wallet" | "gateway"; active: boolean;
  feeType: "fixed" | "percent"; feeValue: number; maximumCharge?: number; instructions?: string;
  mode: "demo" | "live" | "not-applicable"; minimumAmount: number; maximumAmount?: number;
}

const fallbackMethods: PaymentMethodConfiguration[] = [
  { code: "cash-on-delivery", label: "Cash on Delivery", kind: "cash-on-delivery", active: true, feeType: "fixed", feeValue: 0, mode: "not-applicable", minimumAmount: 0 },
];

export const hashCartToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const createCartToken = () => randomBytes(32).toString("base64url");
const confirmationToken = (idempotencyKey: string) => createHmac("sha256", env.JWT_ACCESS_SECRET).update(`order-confirmation:${idempotencyKey}`).digest("base64url");

async function getOrCreateCart(owner: CartOwner) {
  if (owner.customerId) {
    const [customerCart, guestCart] = await Promise.all([
      findCustomerCart(owner.customerId),
      owner.guestTokenHash ? findGuestCart(owner.guestTokenHash) : Promise.resolve(null),
    ]);

    if (customerCart && guestCart && String(customerCart._id) !== String(guestCart._id)) {
      for (const guestItem of guestCart.items) {
        const existing = customerCart.items.find((item) => String(item.product) === String(guestItem.product) && String(item.variant ?? "") === String(guestItem.variant ?? ""));
        if (existing) existing.quantity = Math.min(99, existing.quantity + guestItem.quantity);
        else customerCart.items.push({ product: guestItem.product, variant: guestItem.variant, quantity: guestItem.quantity });
      }
      if (!customerCart.coupon && guestCart.coupon) customerCart.coupon = guestCart.coupon;
      await customerCart.save();
      await guestCart.deleteOne();
      return customerCart;
    }

    if (customerCart) return customerCart;
    if (guestCart) {
      guestCart.customer = new Types.ObjectId(owner.customerId);
      guestCart.guestTokenHash = null;
      await guestCart.save();
      return guestCart;
    }

    try {
      return await createCart({ customerId: owner.customerId });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === 11000) return (await findCustomerCart(owner.customerId))!;
      throw error;
    }
  }

  if (!owner.guestTokenHash) throw new AppError(400, "CART_SESSION_REQUIRED", "A cart session is required.");
  const existing = await findGuestCart(owner.guestTokenHash);
  if (existing) return existing;
  try {
    return await createCart({ guestTokenHash: owner.guestTokenHash });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) return (await findGuestCart(owner.guestTokenHash))!;
    throw error;
  }
}

function couponState(coupon: Awaited<ReturnType<typeof findCoupon>>, lines: ResolvedLine[], subtotal: number) {
  if (!coupon) return { discount: 0 };
  const now = new Date();
  let message: string | undefined;
  if (!coupon.active) message = "This coupon is not active.";
  else if (coupon.startsAt && coupon.startsAt > now) message = "This coupon is not active yet.";
  else if (coupon.endsAt && coupon.endsAt <= now) message = "This coupon has expired.";
  else if (coupon.usageLimit != null && coupon.usageCount >= coupon.usageLimit) message = "This coupon has reached its usage limit.";
  else if (subtotal < coupon.minimumSubtotal) message = `A subtotal of at least ${coupon.minimumSubtotal} is required.`;

  const productIds = new Set(coupon.eligibleProducts.map(String));
  const categoryIds = new Set(coupon.eligibleCategories.map(String));
  const unrestricted = productIds.size === 0 && categoryIds.size === 0;
  const eligibleSubtotal = lines.reduce((total, line) => total + (unrestricted || productIds.has(line.productId) || (line.categoryId && categoryIds.has(line.categoryId)) ? line.lineTotal : 0), 0);
  if (!message && eligibleSubtotal === 0) message = "This coupon does not apply to the products in your cart.";

  let discount = 0;
  if (!message) {
    discount = coupon.discountType === "percent" ? Math.floor(eligibleSubtotal * coupon.value / 100) : Math.min(coupon.value, eligibleSubtotal);
    if (coupon.maximumDiscount != null) discount = Math.min(discount, coupon.maximumDiscount);
  }
  return { discount, coupon: { id: String(coupon._id), code: coupon.code, valid: !message, ...(message ? { message } : {}) } };
}

async function resolveCart(cart: CartDocument, session?: ClientSession): Promise<ResolvedCart> {
  const productIds = cart.items.map((item) => item.product);
  const variantIds = cart.items.flatMap((item) => item.variant ? [item.variant] : []);
  // Operations sharing a transaction session must run in sequence.
  const [productRecords, variantRecords] = session
    ? [await findCartProducts(productIds, session), await findCartVariants(variantIds, session)]
    : await Promise.all([findCartProducts(productIds), findCartVariants(variantIds)]);
  const products = productRecords as unknown as CatalogProduct[];
  const variants = variantRecords as unknown as CatalogVariant[];
  const productMap = new Map(products.map((product) => [String(product._id), product]));
  const variantMap = new Map(variants.map((variant) => [String(variant._id), variant]));
  const mediaIds = [...new Set(products.flatMap((product) => product.images.map((image) => String(image.asset))).concat(variants.flatMap((variant) => variant.images.map((image) => String(image.asset)))) )];
  const media = new Map((await findCartMedia(mediaIds)).map((asset) => [String(asset._id), asset]));

  const lines: ResolvedLine[] = cart.items.map((item) => {
    const product = productMap.get(String(item.product));
    const variant = item.variant ? variantMap.get(String(item.variant)) : undefined;
    const productAvailable = Boolean(product && product.status === "active" && !product.deletedAt);
    const variantValid = product?.hasVariants ? Boolean(variant && variant.status === "active" && String(variant.product) === String(product._id)) : !variant;
    const stockOwner = variant ?? product;
    const availableStock = stockOwner ? Math.max(0, stockOwner.stock - stockOwner.reservedStock) : 0;
    const unitPrice = variant ? (variant.salePrice ?? variant.price) : product ? (product.salePrice ?? product.basePrice) : 0;
    const references = variant?.images.length ? variant.images : (product?.images ?? []);
    const reference = [...references].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0];
    const asset = reference ? media.get(String(reference.asset)) : undefined;
    const weightGrams = variant?.weightGrams ?? product?.weightGrams;
    let issue: string | undefined;
    if (!productAvailable) issue = "This product is no longer available.";
    else if (!variantValid) issue = product?.hasVariants ? "Choose an available product variant." : "This variant is not valid for the product.";
    else if (availableStock < item.quantity) issue = availableStock > 0 ? `Only ${availableStock} available.` : "Currently out of stock.";
    return {
      id: String(item._id), productId: String(item.product), ...(item.variant ? { variantId: String(item.variant) } : {}),
      productName: product?.name ?? "Unavailable product", sku: variant?.sku ?? product?.sku ?? "UNAVAILABLE",
      attributes: variant?.attributes ?? [], quantity: item.quantity, unitPrice, costPrice: variant?.costPrice ?? product?.costPrice ?? 0,
      lineTotal: unitPrice * item.quantity, availableStock, available: !issue, ...(issue ? { issue } : {}),
      ...(weightGrams !== undefined ? { weightGrams } : {}),
      ...(product ? { categoryId: String(product.category), product } : {}), ...(variant ? { variant } : {}),
      ...(asset?.publicUrl ? { image: { url: asset.publicUrl, alt: reference?.alt || asset.alt || product?.name || "Product", ...(asset.width ? { width: asset.width } : {}), ...(asset.height ? { height: asset.height } : {}) } } : {}),
    };
  });
  const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);
  const coupon = cart.coupon ? await findCoupon(cart.coupon, session) : null;
  return { cart, lines, subtotal, ...couponState(coupon, lines, subtotal) };
}

const publicCart = (resolved: ResolvedCart) => ({
  id: String(resolved.cart._id),
  items: resolved.lines.map((line) => ({
    id: line.id, productId: line.productId, ...(line.variantId ? { variantId: line.variantId } : {}), productName: line.productName,
    sku: line.sku, attributes: line.attributes, quantity: line.quantity, unitPrice: line.unitPrice, lineTotal: line.lineTotal,
    availableStock: line.availableStock, available: line.available, ...(line.issue ? { issue: line.issue } : {}), ...(line.image ? { image: line.image } : {}),
  })),
  itemCount: resolved.lines.reduce((total, line) => total + line.quantity, 0),
  subtotal: resolved.subtotal,
  discount: resolved.discount,
  totalBeforeDelivery: Math.max(0, resolved.subtotal - resolved.discount),
  ...(resolved.coupon ? { coupon: resolved.coupon } : {}),
  valid: resolved.lines.length > 0 && resolved.lines.every((line) => line.available) && (!resolved.coupon || resolved.coupon.valid),
});

export async function getCart(owner: CartOwner) {
  return publicCart(await resolveCart(await getOrCreateCart(owner)));
}

export async function getPurchaseOptions(productId: string) {
  const product = await Product.findOne({ _id: productId, status: "active", deletedAt: null }).select("name hasVariants stock reservedStock basePrice salePrice images").lean();
  if (!product) throw new AppError(404, "PRODUCT_NOT_AVAILABLE", "This product is not available.");
  const reference = [...(product.images ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)[0];
  const variants = product.hasVariants ? await ProductVariant.find({ product: product._id, status: "active" }).select("attributes sku price salePrice stock reservedStock images").sort({ createdAt: 1 }).lean() : [];
  const assetIds = variants.flatMap((variant) => (variant.images ?? []).map(({ asset }) => asset));
  if (reference) assetIds.push(reference.asset);
  const media = new Map((await findCartMedia(assetIds)).map((asset) => [String(asset._id), asset]));
  const primaryAsset = reference ? media.get(String(reference.asset)) : undefined;
  const image = primaryAsset?.publicUrl ? { url: primaryAsset.publicUrl, alt: reference?.alt || primaryAsset.alt || product.name } : undefined;
  if (!product.hasVariants) return { productId, productName: product.name, hasVariants: false, options: [], price: product.salePrice ?? product.basePrice, availableStock: Math.max(0, product.stock - product.reservedStock), image };
  return {
    productId, productName: product.name, hasVariants: true, image,
    options: variants.map((variant) => ({
      id: String(variant._id), sku: variant.sku, attributes: variant.attributes, price: variant.salePrice ?? variant.price,
      ...(variant.salePrice != null ? { originalPrice: variant.price } : {}), availableStock: Math.max(0, variant.stock - variant.reservedStock), inStock: variant.stock > variant.reservedStock,
      images: (variant.images ?? []).flatMap(({ asset, alt }) => {
        const image = media.get(String(asset));
        return image?.publicUrl ? [{ assetId: String(asset), url: image.publicUrl, alt: alt || image.alt || product.name }] : [];
      }),
    })),
  };
}

export async function addCartItem(owner: CartOwner, input: AddCartItemInput) {
  const cart = await getOrCreateCart(owner);
  const product = await Product.findOne({ _id: input.productId, status: "active", deletedAt: null });
  if (!product) throw new AppError(404, "PRODUCT_NOT_AVAILABLE", "This product is not available.");
  if (product.hasVariants && !input.variantId) throw new AppError(422, "VARIANT_REQUIRED", "Choose a product variant before adding this item.");
  if (!product.hasVariants && input.variantId) throw new AppError(422, "INVALID_VARIANT", "This product does not use variants.");
  const variant = input.variantId ? await ProductVariant.findOne({ _id: input.variantId, product: product._id, status: "active" }) : null;
  if (input.variantId && !variant) throw new AppError(422, "INVALID_VARIANT", "This product variant is not available.");
  const availableStock = Math.max(0, (variant?.stock ?? product.stock) - (variant?.reservedStock ?? product.reservedStock));
  const existing = cart.items.find((item) => String(item.product) === input.productId && String(item.variant ?? "") === (input.variantId ?? ""));
  const nextQuantity = (existing?.quantity ?? 0) + input.quantity;
  if (nextQuantity > availableStock) throw new AppError(409, "INSUFFICIENT_STOCK", availableStock ? `Only ${availableStock} item(s) are available.` : "This item is out of stock.");
  if (existing) existing.quantity = nextQuantity;
  else cart.items.push({ product: product._id, ...(variant ? { variant: variant._id } : {}), quantity: input.quantity });
  await cart.save();
  return publicCart(await resolveCart(cart));
}

export async function updateCartItem(owner: CartOwner, itemId: string, input: UpdateCartItemInput) {
  const cart = await getOrCreateCart(owner);
  const item = cart.items.id(itemId);
  if (!item) throw new AppError(404, "CART_ITEM_NOT_FOUND", "Cart item was not found.");
  item.quantity = input.quantity;
  const resolved = await resolveCart(cart);
  const line = resolved.lines.find((candidate) => candidate.id === itemId);
  if (!line || line.availableStock < input.quantity) throw new AppError(409, "INSUFFICIENT_STOCK", line?.availableStock ? `Only ${line.availableStock} item(s) are available.` : "This item is out of stock.");
  await cart.save();
  return publicCart(await resolveCart(cart));
}

export async function removeCartItem(owner: CartOwner, itemId: string) {
  const cart = await getOrCreateCart(owner);
  const item = cart.items.id(itemId);
  if (!item) throw new AppError(404, "CART_ITEM_NOT_FOUND", "Cart item was not found.");
  item.deleteOne();
  await cart.save();
  return publicCart(await resolveCart(cart));
}

export async function applyCartCoupon(owner: CartOwner, code: string) {
  const cart = await getOrCreateCart(owner);
  const coupon = await findCouponByCode(code);
  if (!coupon) throw new AppError(422, "COUPON_INVALID", "This coupon is not valid.");
  cart.coupon = coupon._id;
  const resolved = await resolveCart(cart);
  if (!resolved.coupon?.valid) throw new AppError(422, "COUPON_INVALID", resolved.coupon?.message ?? "This coupon is not valid.");
  await cart.save();
  return publicCart(resolved);
}

export async function removeCartCoupon(owner: CartOwner) {
  const cart = await getOrCreateCart(owner);
  cart.set("coupon", null);
  await cart.save();
  return publicCart(await resolveCart(cart));
}

async function checkoutConfiguration() {
  const settings = await findCheckoutSettings();
  const checkout = settings?.checkout as unknown as { guestCheckoutEnabled?: boolean; paymentMethods?: PaymentMethodConfiguration[] } | undefined;
  return { guestCheckoutEnabled: checkout?.guestCheckoutEnabled ?? true, paymentMethods: (checkout?.paymentMethods?.length ? checkout.paymentMethods : fallbackMethods).filter((method) => method.active) };
}

function paymentCharge(method: PaymentMethodConfiguration, amount: number) {
  const charge = method.feeType === "percent" ? Math.floor(amount * method.feeValue / 100) : method.feeValue;
  return method.maximumCharge == null ? charge : Math.min(charge, method.maximumCharge);
}

interface DeliveryDestination {
  _id?: Types.ObjectId;
  code: string;
  label: string;
  division: string;
  district: string;
  area?: string | null;
  zone?: { _id: Types.ObjectId; name: string } | Types.ObjectId | null;
}

const normalizeArea = (name?: string | null) => name?.normalize("NFC").trim().toLowerCase().replace(/\s+/gu, " ") ?? "";

async function resolveDeliveryDestination(input: Exclude<CheckoutLocationInput, { deliveryArea: CheckoutDeliveryArea }>, pricedZones: Set<string>, session?: ClientSession): Promise<DeliveryDestination> {
  if ("locationId" in input) {
    const listed = await findDeliveryLocation(input.locationId, session);
    if (!listed) throw new AppError(422, "DELIVERY_LOCATION_UNAVAILABLE", "Choose an available delivery location.");
    return listed;
  }

  const region = findBangladeshDistrict(input.districtCode);
  if (!region) throw new AppError(422, "DELIVERY_LOCATION_UNAVAILABLE", "Choose a district in Bangladesh.");
  const division = normalizeBangladeshRegion(region.division);
  const district = normalizeBangladeshRegion(region.district);
  const candidates = (await findDeliveryLocationsByDistrict(districtSearchTerms(region.district), session))
    .filter((location) => normalizeBangladeshRegion(location.division) === division && normalizeBangladeshRegion(location.district) === district);
  const sameArea = candidates.filter((location) => normalizeArea(location.area) === normalizeArea(input.area));
  // Some imports register an area more than once. Prefer the listing with a configured zone rate.
  const isPriced = (location: DeliveryDestination) => {
    const zone = location.zone;
    return zone && pricedZones.has(String("_id" in zone ? zone._id : zone));
  };
  const listed = sameArea.find(isPriced) ?? sameArea[0];
  if (listed) return listed;

  const districtLocation = candidates.find((location) => !location.area && isPriced(location));
  return {
    code: `BD-${region.code.toUpperCase()}`, label: `${input.area}, ${region.district}`,
    division: region.division, district: region.district, area: input.area,
    ...(districtLocation?.zone ? { zone: districtLocation.zone } : {}),
  };
}

function checkoutAreaRule(area: CheckoutDeliveryArea, rules: Awaited<ReturnType<typeof findDeliveryRules>>) {
  const outsideRate = rules.find((rule) => rule.scope === "default");
  return area === "inside-dhaka" ? rules.find(isDhakaDistrictRule) ?? outsideRate : outsideRate;
}

interface DeliveryQuote {
  ruleId: string;
  ruleName: string;
  scope: Awaited<ReturnType<typeof findDeliveryRules>>[number]["scope"];
  fee: number;
  baseFee: number;
  weightFee: number;
  freeDeliveryApplied: boolean;
  totalWeightGrams?: number;
  locationId?: string;
  locationCode: string;
  locationLabel: string;
  zoneName?: string;
  division?: string;
  district?: string;
  area?: string;
  etaMinDays: number;
  etaMaxDays: number;
}

async function deliveryQuote(input: CheckoutLocationInput, merchandiseTotal: number, lines: ResolvedLine[], session?: ClientSession): Promise<DeliveryQuote> {
  const rules = await findDeliveryRules(session);
  if ("deliveryArea" in input) {
    const rule = checkoutAreaRule(input.deliveryArea, rules);
    if (!rule) throw new AppError(422, "DELIVERY_UNAVAILABLE", "Delivery is not configured for this area yet.");
    return {
      ruleId: String(rule._id), ruleName: rule.name, scope: rule.scope, fee: rule.fee, baseFee: rule.fee,
      weightFee: 0, freeDeliveryApplied: false, locationCode: input.deliveryArea.toUpperCase(),
      locationLabel: input.deliveryArea === "inside-dhaka" ? "Inside Dhaka" : "Outside Dhaka",
      etaMinDays: rule.etaMinDays, etaMaxDays: rule.etaMaxDays,
    };
  }
  const pricedZones = new Set(rules.filter((rule) => rule.scope === "zone").map((rule) => String(rule.zone)));
  const location = await resolveDeliveryDestination(input, pricedZones, session);
  const division = normalizeBangladeshRegion(location.division);
  const district = normalizeBangladeshRegion(location.district);
  const area = normalizeArea(location.area);
  const zoneId = location.zone && typeof location.zone === "object" && "_id" in location.zone ? location.zone._id : location.zone;
  const rule = rules.find((candidate) => candidate.scope === "area" && normalizeBangladeshRegion(candidate.division) === division && normalizeBangladeshRegion(candidate.district) === district && normalizeArea(candidate.area) === area)
    ?? rules.find((candidate) => candidate.scope === "district" && normalizeBangladeshRegion(candidate.division) === division && normalizeBangladeshRegion(candidate.district) === district)
    ?? rules.find((candidate) => candidate.scope === "division" && normalizeBangladeshRegion(candidate.division) === division)
    ?? (zoneId ? rules.find((candidate) => candidate.scope === "zone" && String(candidate.zone) === String(zoneId)) : undefined)
    ?? rules.find((candidate) => candidate.scope === "default");
  if (!rule) throw new AppError(422, "DELIVERY_UNAVAILABLE", "Delivery is not configured for this location yet.");
  const weights = lines.map((line) => line.weightGrams == null ? undefined : line.weightGrams * line.quantity);
  const totalWeightGrams = weights.every((weight): weight is number => weight !== undefined) ? weights.reduce((total, weight) => total + weight, 0) : undefined;
  let weightFee = 0;
  if (rule.weightBrackets.length) {
    if (totalWeightGrams === undefined) throw new AppError(422, "DELIVERY_WEIGHT_REQUIRED", "Shipping weight is missing for one or more cart items.");
    const bracket = rule.weightBrackets.find((candidate) => totalWeightGrams >= candidate.minWeightGrams && (candidate.maxWeightGrams == null || totalWeightGrams <= candidate.maxWeightGrams));
    if (!bracket) throw new AppError(422, "DELIVERY_WEIGHT_UNSUPPORTED", "This delivery rule does not support the cart's total weight.");
    weightFee = bracket.additionalFee;
  }
  const freeDeliveryApplied = rule.freeAbove != null && merchandiseTotal >= rule.freeAbove;
  const fee = freeDeliveryApplied ? 0 : rule.fee + weightFee;
  const zoneName = location.zone && typeof location.zone === "object" && "name" in location.zone ? location.zone.name : undefined;
  return {
    ruleId: String(rule._id), ruleName: rule.name, scope: rule.scope, fee, baseFee: rule.fee, weightFee, freeDeliveryApplied,
    ...(totalWeightGrams !== undefined ? { totalWeightGrams } : {}), ...(location._id ? { locationId: String(location._id) } : {}), locationCode: location.code,
    locationLabel: location.label, division: location.division, district: location.district, area: location.area ?? location.district,
    ...(zoneName ? { zoneName } : {}), etaMinDays: rule.etaMinDays, etaMaxDays: rule.etaMaxDays,
  };
}

async function quoteFromResolved(resolved: ResolvedCart, input: CheckoutQuoteInput, owner: CartOwner, session?: ClientSession) {
  if (!resolved.lines.length) throw new AppError(422, "CART_EMPTY", "Your cart is empty.");
  if (resolved.lines.some((line) => !line.available)) throw new AppError(409, "CART_INVALID", "Resolve unavailable or out-of-stock cart items before checkout.");
  if (resolved.coupon && !resolved.coupon.valid) throw new AppError(422, "COUPON_INVALID", resolved.coupon.message ?? "The applied coupon is no longer valid.");
  const config = await checkoutConfiguration();
  if (!owner.customerId && !config.guestCheckoutEnabled) throw new AppError(401, "GUEST_CHECKOUT_DISABLED", "Sign in to continue to checkout.");
  const method = config.paymentMethods.find((candidate) => candidate.code === input.paymentMethod);
  if (!method) throw new AppError(422, "PAYMENT_METHOD_UNAVAILABLE", "This payment method is not currently available.");
  const merchandiseTotal = Math.max(0, resolved.subtotal - resolved.discount);
  const delivery = await deliveryQuote("location" in input ? input.location : input.address, merchandiseTotal, resolved.lines, session);
  const charge = paymentCharge(method, Math.max(0, resolved.subtotal - resolved.discount));
  const grandTotal = Math.max(0, resolved.subtotal - resolved.discount + delivery.fee + charge);
  if (grandTotal < (method.minimumAmount ?? 0) || (method.maximumAmount != null && grandTotal > method.maximumAmount)) throw new AppError(422, "PAYMENT_AMOUNT_OUT_OF_RANGE", "The order total is outside this payment method's configured limits.");
  const mode = method.code === "cash-on-delivery" ? "not-applicable" : (method.mode ?? "demo");
  return {
    subtotal: resolved.subtotal, discount: resolved.discount, deliveryCharge: delivery.fee, paymentCharge: charge,
    grandTotal, delivery, ...(resolved.coupon ? { coupon: resolved.coupon } : {}),
    paymentMethod: { code: method.code, label: method.label, kind: method.kind, mode, demo: mode === "demo", ...(method.instructions ? { instructions: method.instructions } : {}) },
    availablePaymentMethods: config.paymentMethods.map(({ code, label, kind, mode: configuredMode, instructions }) => ({ code, label, kind, mode: code === "cash-on-delivery" ? "not-applicable" : (configuredMode ?? "demo"), demo: configuredMode === "demo", ...(instructions ? { instructions } : {}) })),
  };
}

export async function getCheckoutOptions() {
  const [config, rules] = await Promise.all([checkoutConfiguration(), findDeliveryRules()]);
  return {
    guestCheckoutEnabled: config.guestCheckoutEnabled,
    paymentMethods: config.paymentMethods.map(({ code, label, kind, mode, instructions }) => ({ code, label, kind, mode: code === "cash-on-delivery" ? "not-applicable" : (mode ?? "demo"), demo: mode === "demo", ...(instructions ? { instructions } : {}) })),
    deliveryAreas: checkoutDeliveryAreas.map((area) => ({ area, fee: checkoutAreaRule(area, rules)?.fee ?? null })),
  };
}

export async function getCheckoutQuote(owner: CartOwner, input: CheckoutQuoteInput) {
  const cart = input.quickOrder ? await quickOrderCart(input.quickOrder, input.couponCode) : await getOrCreateCart(owner);
  const resolved = await resolveCart(cart);
  return quoteFromResolved(resolved, input, owner);
}

async function quickOrderCart(item: AddCartItemInput, couponCode?: string) {
  let couponId: Types.ObjectId | undefined;
  if (couponCode) {
    const coupon = await findCouponByCode(couponCode);
    if (!coupon) throw new AppError(422, "COUPON_INVALID", "This coupon is not valid.");
    couponId = coupon._id;
  }
  return new Cart({
    items: [{ product: item.productId, variant: item.variantId, quantity: item.quantity }],
    ...(couponId ? { coupon: couponId } : {}),
  });
}

function orderNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `NT-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

async function publicOrder(order: NonNullable<Awaited<ReturnType<typeof findOrderForConfirmation>>>) {
  const [payment, shipment] = await Promise.all([findPaymentForOrder(order._id), findShipmentForOrder(order._id)]);
  return {
    orderNumber: order.orderNumber, status: order.status, placedAt: order.placedAt.toISOString(),
    customer: { name: order.shippingAddressSnapshot.recipientName, phone: order.shippingAddressSnapshot.phone, ...(order.guestEmailSnapshot ? { email: order.guestEmailSnapshot } : {}) },
    address: { line1: order.shippingAddressSnapshot.line1, ...(order.shippingAddressSnapshot.line2 ? { line2: order.shippingAddressSnapshot.line2 } : {}), area: order.shippingAddressSnapshot.area, district: order.shippingAddressSnapshot.district, division: order.shippingAddressSnapshot.division },
    items: order.items.map((item) => ({ name: item.productNameSnapshot, sku: item.skuSnapshot, attributes: item.variantAttributesSnapshot, quantity: item.quantity, unitPrice: item.unitPriceSnapshot, lineTotal: item.lineTotal, ...(item.imageSnapshot ? { image: item.imageSnapshot } : {}) })),
    totals: { subtotal: order.subtotal, discount: order.discountTotal, deliveryCharge: order.shippingTotal, paymentCharge: order.paymentCharge, grandTotal: order.grandTotal },
    delivery: { scope: order.deliverySnapshot.scope, locationLabel: order.deliverySnapshot.locationLabel, ...(order.deliverySnapshot.zoneName ? { zoneName: order.deliverySnapshot.zoneName } : {}), freeDeliveryApplied: order.deliverySnapshot.freeDeliveryApplied, etaMinDays: order.deliverySnapshot.etaMinDays, etaMaxDays: order.deliverySnapshot.etaMaxDays },
    payment: { method: order.paymentMethodSnapshot, status: payment?.status ?? "pending", mode: payment?.mode ?? order.paymentConfigurationSnapshot.mode, demo: (payment?.mode ?? order.paymentConfigurationSnapshot.mode) === "demo", verification: payment?.verification ?? "unverified", ...(payment?.provider ? { provider: payment.provider } : {}) },
    tracking: shipment ? { status: shipment.status, courier: shipment.providerNameSnapshot, provider: shipment.providerCodeSnapshot, mode: shipment.mode, demo: shipment.mode === "demo", ...(shipment.trackingNumber ? { trackingNumber: shipment.trackingNumber } : {}), ...(shipment.consignmentId ? { consignmentId: shipment.consignmentId } : {}) } : { status: "pending", demo: false },
  };
}

export async function placeOrder(owner: CartOwner, input: PlaceOrderInput) {
  const stableToken = confirmationToken(input.idempotencyKey);
  const existing = await findOrderByIdempotencyKey(input.idempotencyKey);
  if (existing) return { order: await publicOrder(existing.toObject()), confirmationToken: stableToken, duplicate: true };

  const session = await mongoose.startSession();
  let createdOrderId: Types.ObjectId | undefined;
  try {
    await session.withTransaction(async () => {
      const transactionalCart = input.quickOrder
        ? await quickOrderCart(input.quickOrder, input.couponCode)
        : await Cart.findById((await getOrCreateCart(owner))._id).select("+guestTokenHash").session(session);
      if (!transactionalCart) throw new AppError(404, "CART_NOT_FOUND", "Cart was not found.");
      const resolved = await resolveCart(transactionalCart, session);
      const quote = await quoteFromResolved(resolved, input, owner, session);

      for (const line of resolved.lines) {
        const stockExpression = { $gte: [{ $subtract: ["$stock", "$reservedStock"] }, line.quantity] };
        const updated = line.variant
          ? await ProductVariant.findOneAndUpdate({ _id: line.variant._id, status: "active", $expr: stockExpression } as never, { $inc: { stock: -line.quantity } }, { returnDocument: "after", session })
          : await Product.findOneAndUpdate({ _id: line.product!._id, status: "active", deletedAt: null, hasVariants: false, $expr: stockExpression } as never, { $inc: { stock: -line.quantity } }, { returnDocument: "after", session });
        if (!updated) throw new AppError(409, "INSUFFICIENT_STOCK", `${line.productName} no longer has enough stock.`);
        const quantityAfter = (updated as unknown as { stock: number }).stock;
        await InventoryMovement.create([{ product: line.productId, ...(line.variantId ? { variant: line.variantId } : {}), balance: "stock", delta: -line.quantity, quantityAfter, reason: "sale", reference: input.idempotencyKey, idempotencyKey: `${input.idempotencyKey}:${line.id}` }], { session });
      }

      if (transactionalCart.coupon) {
        const couponUpdate = await Coupon.updateOne({ _id: transactionalCart.coupon, active: true, $or: [{ usageLimit: { $exists: false } }, { $expr: { $lt: ["$usageCount", "$usageLimit"] } }] }, { $inc: { usageCount: 1 } }, { session });
        if (!couponUpdate.modifiedCount) throw new AppError(409, "COUPON_EXHAUSTED", "The coupon reached its usage limit before checkout completed.");
      }

      const [created] = await Order.create([{
        orderNumber: orderNumber(), ...(owner.customerId ? { customer: owner.customerId } : {}), ...(input.address.email ? { guestEmailSnapshot: input.address.email } : {}),
        items: resolved.lines.map((line) => ({ product: line.productId, ...(line.variantId ? { variant: line.variantId } : {}), productNameSnapshot: line.productName, skuSnapshot: line.sku, variantAttributesSnapshot: line.attributes, ...(line.image ? { imageSnapshot: { url: line.image.url, alt: line.image.alt } } : {}), ...(line.product?.warranty ? { warrantySnapshot: line.product.warranty } : {}), unitPriceSnapshot: line.unitPrice, costPriceSnapshot: line.costPrice, quantity: line.quantity, lineTotal: line.lineTotal })),
        shippingAddressSnapshot: {
          recipientName: input.address.name, phone: input.address.phone, line1: input.address.address,
          ...(input.address.addressLine2 ? { line2: input.address.addressLine2 } : {}),
          ...(quote.delivery.area ? { area: quote.delivery.area } : {}),
          ...(quote.delivery.district ? { district: quote.delivery.district } : {}),
          ...(quote.delivery.division ? { division: quote.delivery.division } : {}),
          ...(input.address.postalCode ? { postalCode: input.address.postalCode } : {}), countryCode: "BD",
        },
        deliverySnapshot: { rule: quote.delivery.ruleId, ruleName: quote.delivery.ruleName, scope: quote.delivery.scope, locationCode: quote.delivery.locationCode, locationLabel: quote.delivery.locationLabel, ...(quote.delivery.zoneName ? { zoneName: quote.delivery.zoneName } : {}), ...(quote.delivery.totalWeightGrams !== undefined ? { totalWeightGrams: quote.delivery.totalWeightGrams } : {}), baseFee: quote.delivery.baseFee, weightFee: quote.delivery.weightFee, freeDeliveryApplied: quote.delivery.freeDeliveryApplied, fee: quote.delivery.fee, etaMinDays: quote.delivery.etaMinDays, etaMaxDays: quote.delivery.etaMaxDays },
        ...(transactionalCart.coupon ? { coupon: transactionalCart.coupon } : {}), paymentMethodSnapshot: input.paymentMethod,
        paymentConfigurationSnapshot: { title: quote.paymentMethod.label, kind: quote.paymentMethod.kind, mode: quote.paymentMethod.mode },
        subtotal: quote.subtotal, shippingTotal: quote.deliveryCharge, paymentCharge: quote.paymentCharge, discountTotal: quote.discount, taxTotal: 0, grandTotal: quote.grandTotal,
        idempotencyKey: input.idempotencyKey, confirmationTokenHash: hashCartToken(stableToken), status: input.paymentMethod === "cash-on-delivery" ? "confirmed" : "pending", paymentStatus: input.paymentMethod === "cash-on-delivery" ? "unpaid" : "pending", statusHistory: [{ status: input.paymentMethod === "cash-on-delivery" ? "confirmed" : "pending", actorRole: "system", note: "Order placed." }], ...(input.customerNote ? { customerNote: input.customerNote } : {}),
      }], { session });
      if (!created) throw new AppError(500, "ORDER_CREATION_FAILED", "The order could not be created.");
      createdOrderId = created._id;
      const methodKind = quote.paymentMethod.kind;
      await Payment.create([{ order: created._id, amount: quote.grandTotal, method: methodKind, mode: quote.paymentMethod.mode, ...(input.paymentMethod !== "cash-on-delivery" ? { provider: input.paymentMethod } : {}), status: "pending", verification: "unverified" }], { session });
      if (!input.quickOrder) {
        transactionalCart.items.splice(0, transactionalCart.items.length);
        transactionalCart.set("coupon", null);
        await transactionalCart.save({ session });
      }
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      const duplicate = await findOrderByIdempotencyKey(input.idempotencyKey);
      if (duplicate) return { order: await publicOrder(duplicate.toObject()), confirmationToken: stableToken, duplicate: true };
    }
    throw error;
  } finally {
    await session.endSession();
  }
  if (!createdOrderId) throw new AppError(500, "ORDER_CREATION_FAILED", "The order could not be created.");
  const created = await findOrderForConfirmation((await Order.findById(createdOrderId).select("orderNumber").lean())!.orderNumber);
  if (!created) throw new AppError(500, "ORDER_CREATION_FAILED", "The created order could not be loaded.");
  return { order: await publicOrder(created), confirmationToken: stableToken, duplicate: false };
}

export async function getOrderConfirmation(owner: CartOwner, orderNumberValue: string, token?: string) {
  const order = await findOrderForConfirmation(orderNumberValue);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  const ownsOrder = Boolean(owner.customerId && order.customer && String(order.customer) === owner.customerId);
  const hasToken = Boolean(token && order.confirmationTokenHash && hashCartToken(token) === order.confirmationTokenHash);
  if (!ownsOrder && !hasToken) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  return publicOrder(order);
}

export async function trackOrder(orderNumberValue: string, phone: string) {
  const order = await findOrderForConfirmation(orderNumberValue);
  if (!order || order.shippingAddressSnapshot.phone !== phone) throw new AppError(404, "ORDER_NOT_FOUND", "No order matched those details.");
  const shipment = await findShipmentForOrder(order._id);
  return {
    orderNumber: order.orderNumber, orderStatus: order.status, placedAt: order.placedAt.toISOString(),
    deliveryEstimate: { minDays: order.deliverySnapshot.etaMinDays, maxDays: order.deliverySnapshot.etaMaxDays },
    shipment: shipment ? {
      status: shipment.status, courier: shipment.providerNameSnapshot, provider: shipment.providerCodeSnapshot,
      mode: shipment.mode, demo: shipment.mode === "demo",
      ...(shipment.trackingNumber ? { trackingNumber: shipment.trackingNumber } : {}),
      ...(shipment.consignmentId ? { consignmentId: shipment.consignmentId } : {}),
      timeline: shipment.history.map((entry) => ({ status: entry.status, at: entry.at.toISOString(), ...(entry.note ? { note: entry.note } : {}) })),
      lastUpdate: (shipment.lastSyncedAt ?? shipment.updatedAt).toISOString(),
    } : { status: "pending", demo: false, timeline: [{ status: "pending", at: order.placedAt.toISOString(), note: "Order received." }], lastUpdate: order.placedAt.toISOString() },
  };
}
