import { env } from "../config/env.js";
import { Types } from "mongoose";
import { Brand, Category, Product, ProductVariant } from "../models/catalog.js";
import { MediaAsset } from "../models/experience.js";
import { DeliveryLocation, DeliveryRule, DeliveryZone } from "../models/fulfillment.js";

export interface DemoSeedOptions { namespace?: string }

const LEGACY_DEMO_IMAGE_URL = "https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?auto=format&fit=crop&w=1200&q=80";
const taka = (value: number) => value * 100;
const lifestyleCatalog = [
  ["door-draft-stopper", "Double-Sided Door Draft Stopper", "home-kitchen", "home", "A slide-on foam door seal that helps block drafts and dust.", 390, 290, 160, 240],
  ["rotating-makeup-organizer", "Rotating Makeup Organizer", "beauty-care", "organizer", "Clear, tiered storage with rotating access to everyday cosmetics.", 1490, 1190, 710, 780],
  ["knit-hat-scarf-set", "Knit Hat & Scarf Set", "fashion", "winter", "A matching wine-red knit beanie and scarf.", 990, 690, 370, 350],
  ["dual-wheel-ab-roller", "Dual-Wheel Ab Roller", "sports-outdoors", "fitness", "A compact ab roller with padded elbow rests and two wheels.", 2490, 1990, 1230, 1650],
  ["ribbed-carry-on", "Ribbed Carry-On Suitcase", "bags-travel", "travel", "A silver hard-shell suitcase with four spinner wheels and a telescoping handle.", 7990, 6990, 4800, 2700],
  ["clip-on-car-visor", "Clip-On Car Sun Visor Shade", "car-accessories", "auto", "A tinted clip-on shade with an adjustable hinge.", 1390, 1190, 660, 320],
  ["canvas-weekender-backpack", "Canvas Weekender Backpack", "bags-travel", "backpack", "A forest-green canvas backpack with brass hardware and external pockets.", 3290, 2790, 1590, 950],
  ["ceramic-pour-over-set", "Ceramic Pour-Over Coffee Set", "home-kitchen", "coffee", "Ivory ceramic dripper, glass carafe and matching mug.", 2190, 1790, 1090, 980],
  ["sage-knit-sneakers", "Sage Knit Sneakers", "fashion", "sneaker", "Ivory knit sneakers with sage heel detail for everyday wear.", 2990, 2490, 1480, 710],
  ["insulated-loop-bottle", "Insulated Loop Bottle", "sports-outdoors", "bottle", "A charcoal insulated stainless-steel bottle with a loop lid.", 1490, 1190, 680, 490],
  ["daily-care-serum", "Daily Care Serum", "beauty-care", "serum", "A lightweight facial serum in a glass dropper bottle.", 990, 790, 460, 140],
] as const;

export async function seedDemoProducts(options: DemoSeedOptions = {}) {
  const namespace = (options.namespace ?? "main").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "main";
  const prefix = namespace === "main" ? "" : `${namespace}-`;
  const skuPrefix = namespace === "main" ? "DEMO" : namespace.toUpperCase().slice(0, 12);
  const publicImageUrl = (fileName: string) => new URL(`/images/demo-catalog/${fileName}`, env.CLIENT_ORIGIN).toString();
  let createdProducts = 0;

  if (!(await DeliveryRule.exists({ scope: "default" }))) {
    await DeliveryRule.create({ name: "Outside Dhaka", scope: "default", fee: taka(80), freeAbove: taka(50_000), etaMinDays: 2, etaMaxDays: 5, active: true });
  }
  const dhakaZone = await DeliveryZone.findOne({ code: "DHAKA-CITY" }) ?? await DeliveryZone.create({ name: "Inside Dhaka", code: "DHAKA-CITY", description: "Dhaka city delivery areas.", active: true });
  const nearbyZone = await DeliveryZone.findOne({ code: "NEAR-DHAKA" }) ?? await DeliveryZone.create({ name: "Nearby Dhaka", code: "NEAR-DHAKA", description: "Locations around greater Dhaka.", active: true });
  if (!await DeliveryZone.exists({ code: "OUTSIDE-DHAKA" })) await DeliveryZone.create({ name: "Outside Dhaka", code: "OUTSIDE-DHAKA", description: "Locations outside greater Dhaka.", active: true });
  const locations = [
    { code: "DHAKA-DHANMONDI", label: "Dhanmondi, Dhaka", division: "Dhaka", district: "Dhaka", area: "Dhanmondi", zone: dhakaZone._id, active: true },
    { code: "DHAKA-GULSHAN", label: "Gulshan, Dhaka", division: "Dhaka", district: "Dhaka", area: "Gulshan", zone: dhakaZone._id, active: true },
    { code: "DHAKA-SAVAR", label: "Savar, Dhaka", division: "Dhaka", district: "Dhaka", area: "Savar", zone: nearbyZone._id, active: true },
    { code: "CTG-CITY", label: "Chattogram City", division: "Chattogram", district: "Chattogram", area: "Chattogram City", active: true },
  ];
  for (const location of locations) if (!await DeliveryLocation.exists({ code: location.code })) await DeliveryLocation.create(location);

  const categoryDefinitions = [
    ["smart-devices", "Smart Devices", "Premium connected gadgets."], ["smartphones", "Smartphones", "Modern mobile devices."],
    ["earbuds", "Earbuds", "Compact true-wireless audio."], ["headphones", "Headphones", "Immersive over-ear listening."],
    ["bluetooth-speakers", "Bluetooth Speakers", "Portable wireless sound."], ["smart-watches", "Smart Watches", "Connected health wearables."],
    ["power-banks", "Power Banks", "Portable power for everyday carry."], ["chargers", "Chargers", "Fast and safe wall charging."],
    ["cables", "Cables", "Durable data and charging cables."], ["keyboards", "Keyboards", "Productivity and mechanical keyboards."],
    ["mice", "Mice", "Precision wireless and gaming mice."], ["gaming-accessories", "Gaming Accessories", "Accessories for modern play."],
    ["home-kitchen", "Home & Kitchen", "Practical home essentials and kitchen accessories."],
    ["beauty-care", "Beauty & Personal Care", "Personal care and beauty organizers."],
    ["fashion", "Fashion & Winterwear", "Seasonal clothing and everyday accessories."],
    ["sports-outdoors", "Fitness & Outdoors", "Home workouts and on-the-go essentials."],
    ["bags-travel", "Travel & Luggage", "Bags, carry-ons and travel accessories."],
    ["car-accessories", "Car Accessories", "Practical accessories for your car."],
  ] as const;
  const brandDefinitions = [
    ["nova-labs", "Nova Labs", "Demo-ready future technology."], ["orion-mobile", "Orion Mobile", "Balanced mobile technology."],
    ["sonicraft", "Sonicraft", "Detailed audio with a refined finish."], ["pulse-tech", "Pulse Tech", "Connected everyday wellness."],
    ["voltedge", "VoltEdge", "Compact power and charging hardware."], ["linklab", "LinkLab", "Reliable connectivity accessories."],
    ["keycraft", "Keycraft", "Purposeful desktop tools."], ["arc-gaming", "Arc Gaming", "Responsive gaming accessories."],
    ["everyday-collection", "Everyday Collection", "Demo collection for home, travel and personal style."],
  ] as const;
  const categories = new Map<string, Types.ObjectId>();
  for (const [key, name, description] of categoryDefinitions) {
    const slug = `${prefix}${key}`;
    const category = await Category.findOne({ slug }) ?? await Category.create({ name, slug, description, status: "active" });
    categories.set(key, category._id);
  }
  const featuredSubcategories = [
    ["home-kitchen", "home-improvement", "Home Improvement"],
    ["beauty-care", "makeup-storage", "Makeup Storage"],
    ["fashion", "winter-accessories", "Winter Accessories"],
    ["sports-outdoors", "home-fitness", "Home Fitness"],
    ["bags-travel", "luggage", "Luggage"],
    ["car-accessories", "interior-accessories", "Interior Accessories"],
  ] as const;
  const subcategories = new Map<string, Types.ObjectId>();
  for (const [department, key, name] of featuredSubcategories) {
    const slug = `${prefix}${key}`;
    const parent = categories.get(department);
    if (!parent) throw new Error(`Missing demo department: ${department}`);
    const category = await Category.findOne({ slug }) ?? await Category.create({ name, slug, parent, status: "active" });
    if (String(category.parent) === String(parent)) subcategories.set(department, category._id);
  }
  const brands = new Map<string, Types.ObjectId>();
  for (const [key, name, description] of brandDefinitions) {
    const slug = `${prefix}${key}`;
    const brand = await Brand.findOne({ slug }) ?? await Brand.create({ name, slug, description, status: "active" });
    brands.set(key, brand._id);
  }

  const mediaDefinitions = [
    ["nova-buds", "earbuds.webp", "Nova Buds Pro wireless earbuds"], ["flux-power-bank", "power-bank.webp", "Flux portable power bank"],
    ["orion-x1", "smartphone.webp", "Orion X1 smartphone"], ["aero-buds", "earbuds.webp", "Aero Buds Lite earbuds"],
    ["auralink-studio", "headphones.webp", "Auralink Studio headphones"], ["echobeam-mini", "speaker.webp", "EchoBeam Mini Bluetooth speaker"],
    ["pulse-s2", "smart-watch.webp", "Pulse S2 smart watch"], ["chargecore-20k", "power-bank.webp", "ChargeCore 20K power bank"],
    ["voltedge-gan", "charger.webp", "VoltEdge GaN charger"], ["linklab-cable", "cable.webp", "LinkLab braided USB-C cable"],
    ["keycraft-k75", "keyboard.webp", "Keycraft K75 mechanical keyboard"], ["glide-pro", "mouse.webp", "Glide Pro wireless mouse"],
    ["arc-one", "controller.webp", "Arc One wireless controller"],
    ...lifestyleCatalog.map(([key, name, , photo]) => [key, `${photo}.webp`, name] as const),
  ] as const;
  const media = new Map<string, Types.ObjectId>();
  for (const [key, fileName, alt] of mediaDefinitions) {
    const storageKey = `${namespace}/demo-catalog/${key}-studio-v1.webp`;
    const legacyStorageKey = `${namespace}/demo-catalog/${key}.svg`;
    let asset = await MediaAsset.findOne({ storageProvider: "demo", storageKey });
    asset ??= await MediaAsset.findOne({ storageProvider: "demo", storageKey: legacyStorageKey });
    if (!asset) {
      asset = await MediaAsset.create({ kind: "image", purpose: "product", storageProvider: "demo", storageKey, publicUrl: publicImageUrl(fileName), mimeType: "image/webp", sizeBytes: 0, width: 1100, height: 1100, alt, status: "ready" });
    } else if (asset.storageKey === legacyStorageKey || asset.publicUrl !== publicImageUrl(fileName)) {
      // Only assets still owned by the demo provider are upgraded. Admin uploads use
      // another provider/storage key and remain untouched.
      asset.storageKey = storageKey;
      asset.publicUrl = publicImageUrl(fileName);
      asset.mimeType = "image/webp";
      asset.width = 1100;
      asset.height = 1100;
      asset.alt = alt;
      await asset.save();
    }
    media.set(key, asset._id);
  }

  const legacyMedia = await MediaAsset.findOne({
    storageProvider: "demo",
    storageKey: `${namespace}/nova-buds-demo.webp`,
    publicUrl: LEGACY_DEMO_IMAGE_URL,
  });
  if (legacyMedia) {
    const legacyReferences = [
      [`${namespace}:nova-buds-pro`, "nova-buds"],
      [`${namespace}:flux-power-bank`, "flux-power-bank"],
    ] as const;
    for (const [seedKey, mediaKey] of legacyReferences) {
      const product = await Product.findOne({ seedKey, "images.asset": legacyMedia._id }).select("+seedKey");
      const replacement = media.get(mediaKey);
      if (!product || !replacement) continue;
      for (const reference of product.images) {
        if (String(reference.asset) === String(legacyMedia._id)) reference.asset = replacement;
      }
      await product.save();
    }
    legacyMedia.publicUrl = publicImageUrl("earbuds.webp");
    legacyMedia.mimeType = "image/webp";
    legacyMedia.width = 1100;
    legacyMedia.height = 1100;
    legacyMedia.alt = "Legacy demo technology accessory";
    await legacyMedia.save();
  }

  const ref = (map: Map<string, Types.ObjectId>, key: string) => {
    const value = map.get(key);
    if (!value) throw new Error(`Missing demo seed dependency: ${key}`);
    return value;
  };
  const variant = (suffix: string, attributes: Array<{ name: string; value: string }>, price: number, costPrice: number, stock: number, weightGrams: number, salePrice?: number) => ({
    attributes, sku: `${skuPrefix}-${suffix}`, price: taka(price), ...(salePrice === undefined ? {} : { salePrice: taka(salePrice) }), costPrice: taka(costPrice), stock, weightGrams, images: [], status: "active" as const,
  });
  const image = (key: string, alt: string) => [{ asset: ref(media, key), alt, sortOrder: 0 }];
  const standardWarranty = { durationMonths: 12, terms: "Standard limited hardware warranty." };

  const products = [
    {
      seedKey: `${namespace}:nova-buds-pro`, name: "Nova Buds Pro", slug: `${prefix}nova-buds-pro`, sku: `${skuPrefix}-NOVA-BUDS`, brand: ref(brands, "nova-labs"), category: ref(categories, "smart-devices"),
      shortDescription: "Adaptive audio, low-latency mode, and all-day comfort.", fullDescription: "A polished demo product that remains fully manageable from the Admin product workspace.",
      specifications: [{ name: "Connectivity", value: "Bluetooth 5.4" }, { name: "Battery", value: "36 hours with case" }], features: ["Adaptive noise control", "Spatial audio", "Fast USB-C charging"], warranty: standardWarranty,
      images: image("nova-buds", "Nova Buds Pro"), basePrice: taka(12_900), salePrice: taka(10_900), costPrice: taka(7_200), stock: 0, hasVariants: true, status: "active" as const, featured: true, newArrival: true,
      tags: ["audio", "wireless", "earbuds"], seo: { title: "Nova Buds Pro Wireless Earbuds", description: "Premium adaptive wireless audio." },
      variants: [variant("NOVA-BUDS-GR", [{ name: "Color", value: "Graphite" }], 12_900, 7_200, 18, 180, 10_900), variant("NOVA-BUDS-WH", [{ name: "Color", value: "Cloud White" }], 12_900, 7_200, 12, 180, 10_900)],
    },
    {
      seedKey: `${namespace}:flux-power-bank`, name: "Flux Power Bank", slug: `${prefix}flux-power-bank`, sku: `${skuPrefix}-FLUX-PB`, brand: ref(brands, "nova-labs"), category: ref(categories, "smart-devices"),
      shortDescription: "Compact high-output charging with a clean industrial finish.", fullDescription: "A dependable USB-C power bank for phones, tablets, and lightweight laptops.",
      specifications: [{ name: "Output", value: "65W USB-C PD" }, { name: "Cell", value: "Lithium polymer" }], features: ["Battery status display", "Flight-safe cells"], warranty: { durationMonths: 18, terms: "Limited replacement warranty." },
      images: image("flux-power-bank", "Flux Power Bank"), basePrice: taka(8_900), costPrice: taka(5_400), stock: 0, hasVariants: true, status: "active" as const, bestseller: true,
      tags: ["charging", "power-bank", "usb-c"], seo: { title: "Flux 65W Power Bank", description: "Fast, portable USB-C charging." },
      variants: [variant("FLUX-10K", [{ name: "Capacity", value: "10000mAh" }, { name: "Color", value: "Charcoal" }], 8_900, 5_400, 24, 320), variant("FLUX-20K", [{ name: "Capacity", value: "20000mAh" }, { name: "Color", value: "Charcoal" }], 12_900, 7_800, 16, 520)],
    },
    {
      seedKey: `${namespace}:orion-x1`, name: "Orion X1 5G", slug: `${prefix}orion-x1-5g`, sku: `${skuPrefix}-ORION-X1`, brand: ref(brands, "orion-mobile"), category: ref(categories, "smartphones"),
      shortDescription: "A refined 5G phone with an AMOLED display and all-day battery.", fullDescription: "A slim aluminum phone with a 120Hz display, stabilized camera, and efficient everyday performance.",
      specifications: [{ name: "Display", value: "6.67-inch 120Hz AMOLED" }, { name: "Camera", value: "50MP OIS" }, { name: "Battery", value: "5000mAh" }], features: ["5G dual SIM", "67W fast charging", "Stereo speakers"], warranty: standardWarranty,
      images: image("orion-x1", "Orion X1 5G"), basePrice: taka(49_900), salePrice: taka(46_900), costPrice: taka(37_500), stock: 0, hasVariants: true, status: "active" as const, featured: true,
      tags: ["smartphone", "5g", "android", "amoled"], seo: { title: "Orion X1 5G Smartphone", description: "120Hz AMOLED 5G smartphone with OIS camera." },
      variants: [variant("ORION-X1-8-128-BK", [{ name: "RAM", value: "8GB" }, { name: "Storage", value: "128GB" }, { name: "Color", value: "Midnight Black" }], 49_900, 37_500, 9, 192, 46_900), variant("ORION-X1-12-256-OR", [{ name: "RAM", value: "12GB" }, { name: "Storage", value: "256GB" }, { name: "Color", value: "Solar Orange" }], 57_900, 43_500, 6, 192, 54_900)],
    },
    {
      seedKey: `${namespace}:aero-buds-lite`, name: "Aero Buds Lite", slug: `${prefix}aero-buds-lite`, sku: `${skuPrefix}-AERO-BUDS`, brand: ref(brands, "sonicraft"), category: ref(categories, "earbuds"),
      shortDescription: "Pocket-size true-wireless earbuds tuned for clear calls.", fullDescription: "Lightweight everyday earbuds with dual microphones, touch controls, and dependable battery life.",
      specifications: [{ name: "Driver", value: "10mm dynamic" }, { name: "Battery", value: "28 hours with case" }], features: ["ENC call microphones", "Low-latency mode", "IPX4 splash resistance"], warranty: standardWarranty,
      images: image("aero-buds", "Aero Buds Lite"), basePrice: taka(4_490), salePrice: taka(3_990), costPrice: taka(2_500), stock: 0, hasVariants: true, status: "active" as const, newArrival: true,
      tags: ["earbuds", "tws", "bluetooth"], seo: { title: "Aero Buds Lite TWS Earbuds", description: "Compact TWS earbuds with clear call audio." },
      variants: [variant("AERO-BUDS-BK", [{ name: "Color", value: "Black" }], 4_490, 2_500, 28, 120, 3_990), variant("AERO-BUDS-BL", [{ name: "Color", value: "Blue" }], 4_490, 2_500, 17, 120, 3_990)],
    },
    {
      seedKey: `${namespace}:auralink-studio`, name: "Auralink Studio ANC", slug: `${prefix}auralink-studio-anc`, sku: `${skuPrefix}-AURALINK`, brand: ref(brands, "sonicraft"), category: ref(categories, "headphones"),
      shortDescription: "Comfortable over-ear headphones with hybrid noise cancellation.", fullDescription: "Detailed sound, long-session comfort, and effective noise control for travel and focused work.",
      specifications: [{ name: "Driver", value: "40mm" }, { name: "Battery", value: "55 hours" }], features: ["Hybrid ANC", "Transparency mode", "Multipoint Bluetooth"], warranty: { durationMonths: 18, terms: "Limited hardware warranty." },
      images: image("auralink-studio", "Auralink Studio ANC"), basePrice: taka(18_500), salePrice: taka(16_900), costPrice: taka(11_200), stock: 23, weightGrams: 265, hasVariants: false, status: "active" as const, featured: true,
      tags: ["headphones", "anc", "audio"], seo: { title: "Auralink Studio ANC Headphones", description: "Hybrid ANC headphones with 55-hour battery." }, variants: [],
    },
    {
      seedKey: `${namespace}:echobeam-mini`, name: "EchoBeam Mini", slug: `${prefix}echobeam-mini`, sku: `${skuPrefix}-ECHOBEAM`, brand: ref(brands, "sonicraft"), category: ref(categories, "bluetooth-speakers"),
      shortDescription: "A compact waterproof speaker with warm, room-filling sound.", fullDescription: "Balanced wireless audio from a durable IP67 enclosure designed for desks and day trips.",
      specifications: [{ name: "Output", value: "20W" }, { name: "Battery", value: "16 hours" }], features: ["IP67 waterproof", "Stereo pairing", "USB-C charging"], warranty: standardWarranty,
      images: image("echobeam-mini", "EchoBeam Mini"), basePrice: taka(7_900), salePrice: taka(6_990), costPrice: taka(4_400), stock: 31, weightGrams: 540, hasVariants: false, status: "active" as const, bestseller: true,
      tags: ["speaker", "bluetooth", "portable"], seo: { title: "EchoBeam Mini Bluetooth Speaker", description: "Portable IP67 Bluetooth speaker with 20W output." }, variants: [],
    },
    {
      seedKey: `${namespace}:pulse-s2`, name: "Pulse S2 Smart Watch", slug: `${prefix}pulse-s2-smart-watch`, sku: `${skuPrefix}-PULSE-S2`, brand: ref(brands, "pulse-tech"), category: ref(categories, "smart-watches"),
      shortDescription: "A slim AMOLED smart watch for activity, sleep, and notifications.", fullDescription: "Practical health trends, quick notifications, and a bright always-on display in a lightweight case.",
      specifications: [{ name: "Display", value: "1.43-inch AMOLED" }, { name: "Water resistance", value: "5ATM" }], features: ["Heart-rate and SpO2 trends", "Bluetooth calling", "Up to 10-day battery"], warranty: standardWarranty,
      images: image("pulse-s2", "Pulse S2 Smart Watch"), basePrice: taka(13_900), salePrice: taka(11_900), costPrice: taka(7_600), stock: 0, hasVariants: true, status: "active" as const, newArrival: true,
      tags: ["smart-watch", "fitness", "amoled"], seo: { title: "Pulse S2 AMOLED Smart Watch", description: "AMOLED smart watch with health and calling features." },
      variants: [variant("PULSE-S2-BK", [{ name: "Color", value: "Graphite" }], 13_900, 7_600, 14, 48, 11_900), variant("PULSE-S2-SL", [{ name: "Color", value: "Silver" }], 13_900, 7_600, 10, 48, 11_900)],
    },
    {
      seedKey: `${namespace}:chargecore-20k`, name: "ChargeCore 20K", slug: `${prefix}chargecore-20k`, sku: `${skuPrefix}-CHARGECORE`, brand: ref(brands, "voltedge"), category: ref(categories, "power-banks"),
      shortDescription: "High-capacity power with fast USB-C input and output.", fullDescription: "Multi-device power with a clear charge display and dependable USB-C PD output.",
      specifications: [{ name: "Capacity", value: "20000mAh" }, { name: "Maximum output", value: "30W" }], features: ["USB-C PD", "Dual-device charging", "Digital battery display"], warranty: { durationMonths: 18, terms: "Limited replacement warranty." },
      images: image("chargecore-20k", "ChargeCore 20K"), basePrice: taka(6_900), salePrice: taka(5_990), costPrice: taka(3_800), stock: 36, weightGrams: 420, hasVariants: false, status: "active" as const, bestseller: true,
      tags: ["power-bank", "charging", "20000mah"], seo: { title: "ChargeCore 20K Power Bank", description: "20000mAh USB-C PD power bank." }, variants: [],
    },
    {
      seedKey: `${namespace}:voltedge-gan-65`, name: "VoltEdge GaN 65W", slug: `${prefix}voltedge-gan-65w`, sku: `${skuPrefix}-GAN65`, brand: ref(brands, "voltedge"), category: ref(categories, "chargers"),
      shortDescription: "A travel-ready three-port GaN charger for phone and laptop.", fullDescription: "A compact gallium-nitride charger with intelligent power distribution and broad USB-C PD compatibility.",
      specifications: [{ name: "Output", value: "65W maximum" }, { name: "Ports", value: "2x USB-C, 1x USB-A" }], features: ["GaN efficiency", "PD 3.0 and PPS", "Over-temperature protection"], warranty: { durationMonths: 24, terms: "Limited electrical hardware warranty." },
      images: image("voltedge-gan", "VoltEdge GaN 65W"), basePrice: taka(5_490), salePrice: taka(4_790), costPrice: taka(2_900), stock: 42, weightGrams: 118, hasVariants: false, status: "active" as const, featured: true,
      tags: ["charger", "gan", "usb-c"], seo: { title: "VoltEdge 65W GaN Charger", description: "Compact 65W three-port GaN fast charger." }, variants: [],
    },
    {
      seedKey: `${namespace}:linklab-flex-cable`, name: "LinkLab Flex USB-C Cable", slug: `${prefix}linklab-flex-usb-c-cable`, sku: `${skuPrefix}-LINK-FLEX`, brand: ref(brands, "linklab"), category: ref(categories, "cables"),
      shortDescription: "A soft-braided 100W USB-C cable built for daily use.", fullDescription: "Reinforced connectors, e-marker safety, and a flexible weave that packs easily without tangling.",
      specifications: [{ name: "Power", value: "100W USB-C PD" }, { name: "Data", value: "USB 2.0 480Mbps" }], features: ["E-marker chip", "Reinforced strain relief", "Soft braided jacket"], warranty: standardWarranty,
      images: image("linklab-cable", "LinkLab Flex USB-C Cable"), basePrice: taka(1_490), costPrice: taka(650), stock: 0, hasVariants: true, status: "active" as const,
      tags: ["cable", "usb-c", "100w"], seo: { title: "LinkLab Flex 100W USB-C Cable", description: "Braided 100W USB-C charging cable." },
      variants: [variant("LINK-FLEX-1M", [{ name: "Length", value: "1m" }, { name: "Color", value: "Charcoal" }], 1_490, 650, 55, 58), variant("LINK-FLEX-2M", [{ name: "Length", value: "2m" }, { name: "Color", value: "Orange" }], 1_890, 820, 38, 92)],
    },
    {
      seedKey: `${namespace}:keycraft-k75`, name: "Keycraft K75", slug: `${prefix}keycraft-k75`, sku: `${skuPrefix}-K75`, brand: ref(brands, "keycraft"), category: ref(categories, "keyboards"),
      shortDescription: "A compact mechanical keyboard with wireless multi-device control.", fullDescription: "A hot-swappable 75-percent keyboard with damped acoustics and wired or wireless connectivity.",
      specifications: [{ name: "Layout", value: "75% / 84 keys" }, { name: "Connectivity", value: "2.4GHz, Bluetooth, USB-C" }], features: ["Hot-swappable sockets", "Gasket-mounted plate", "South-facing RGB"], warranty: { durationMonths: 18, terms: "Limited keyboard warranty." },
      images: image("keycraft-k75", "Keycraft K75"), basePrice: taka(11_900), salePrice: taka(10_500), costPrice: taka(6_800), stock: 0, hasVariants: true, status: "active" as const, bestseller: true,
      tags: ["keyboard", "mechanical", "wireless"], seo: { title: "Keycraft K75 Mechanical Keyboard", description: "Wireless hot-swappable 75% mechanical keyboard." },
      variants: [variant("K75-BK-LINEAR", [{ name: "Color", value: "Black" }, { name: "Switch", value: "Linear" }, { name: "Layout", value: "ANSI" }], 11_900, 6_800, 12, 890, 10_500), variant("K75-WH-TACTILE", [{ name: "Color", value: "White" }, { name: "Switch", value: "Tactile" }, { name: "Layout", value: "ANSI" }], 12_400, 7_100, 8, 890, 10_900)],
    },
    {
      seedKey: `${namespace}:glide-pro-mouse`, name: "Glide Pro Wireless Mouse", slug: `${prefix}glide-pro-wireless-mouse`, sku: `${skuPrefix}-GLIDE-PRO`, brand: ref(brands, "keycraft"), category: ref(categories, "mice"),
      shortDescription: "A lightweight precision mouse for focused work and play.", fullDescription: "A precise sensor, low-latency wireless performance, and a balanced ergonomic shell.",
      specifications: [{ name: "Sensor", value: "26,000 DPI optical" }, { name: "Polling rate", value: "1000Hz" }], features: ["Tri-mode connectivity", "Rechargeable USB-C battery", "Six programmable buttons"], warranty: { durationMonths: 18, terms: "Limited mouse warranty." },
      images: image("glide-pro", "Glide Pro Wireless Mouse"), basePrice: taka(6_900), salePrice: taka(5_990), costPrice: taka(3_700), stock: 29, weightGrams: 69, hasVariants: false, status: "active" as const, newArrival: true,
      tags: ["mouse", "wireless", "gaming"], seo: { title: "Glide Pro Wireless Mouse", description: "69g wireless mouse with a 26K DPI sensor." }, variants: [],
    },
    {
      seedKey: `${namespace}:arc-one-controller`, name: "Arc One Wireless Controller", slug: `${prefix}arc-one-wireless-controller`, sku: `${skuPrefix}-ARC-ONE`, brand: ref(brands, "arc-gaming"), category: ref(categories, "gaming-accessories"),
      shortDescription: "A responsive multi-platform controller with hall-effect sticks.", fullDescription: "Drift-resistant controls, adjustable triggers, and comfortable wireless play across PC and mobile.",
      specifications: [{ name: "Connectivity", value: "2.4GHz, Bluetooth, USB-C" }, { name: "Battery", value: "22 hours" }], features: ["Hall-effect sticks", "Dual programmable back buttons", "Adjustable trigger stops"], warranty: standardWarranty,
      images: image("arc-one", "Arc One Wireless Controller"), basePrice: taka(8_900), salePrice: taka(7_900), costPrice: taka(5_100), stock: 19, weightGrams: 246, hasVariants: false, status: "active" as const, featured: true,
      tags: ["controller", "gaming", "wireless"], seo: { title: "Arc One Wireless Gaming Controller", description: "Hall-effect multi-platform wireless controller." }, variants: [],
    },
  ];

  const lifestyleProducts = lifestyleCatalog.map(([key, name, category, , description, price, salePrice, cost, weight], index) => ({
    seedKey: `${namespace}:${key}`,
    sku: `${skuPrefix}-LIFE-${key.toUpperCase()}`,
    slug: `${prefix}${key}`,
    name,
    brand: ref(brands, "everyday-collection"),
    category: ref(categories, category),
    ...(index < featuredSubcategories.length && subcategories.has(category) ? { subcategory: subcategories.get(category) } : {}),
    shortDescription: description,
    fullDescription: description,
    images: image(key, name),
    basePrice: taka(price),
    salePrice: taka(salePrice),
    costPrice: taka(cost),
    weightGrams: weight,
    stock: 25,
    hasVariants: false,
    status: "active" as const,
    featured: index < featuredSubcategories.length,
    newArrival: index < featuredSubcategories.length,
    tags: [category.replaceAll("-", " "), "demo"],
    variants: [],
  }));

  for (const definition of [...products, ...lifestyleProducts]) {
    const existing = await Product.findOne({ $or: [{ seedKey: definition.seedKey }, { sku: definition.sku }] }).select("+seedKey");
    if (existing) continue;
    const { variants, ...productData } = definition;
    const product = new Product(productData as Record<string, unknown>);
    await product.save();
    if (variants.length) await ProductVariant.insertMany(variants.map((item) => ({ ...item, product: product._id })) as Array<Record<string, unknown>>);
    createdProducts += 1;
  }
  return { createdProducts, totalDefinitions: products.length + lifestyleProducts.length };
}
