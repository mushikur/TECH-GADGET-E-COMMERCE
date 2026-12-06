import type { WebsiteLocale } from "@/services/website-customization-service";

export interface HomeInfoItem {
  key: string;
  icon: string;
  title: string;
  description?: string;
  meta?: string;
}

export const homeContent = {
  en: {
    heroEyebrow: "Collections for everyday life", heroTitle: "Little upgrades.", heroAccent: "Better days.",
    heroBody: "Shop home essentials, personal care, winter style, fitness gear, travel finds and car accessories in one place.",
    shop: "Shop the collection",
    featured: ["Editor’s selection", "Featured products", "Explore picks from across our departments."],
    arrivals: ["Just landed", "New arrivals", "See what’s new across the store."],
    best: ["Customer favourites", "Best sellers", "Proven performers people keep recommending."],
    trending: ["Now in rotation", "Trending products", "Discover products from across the store."],
    flash: ["Limited-time pricing", "Flash deals", "Shop current offers across departments."],
    categories: ["Departments", "Shop by category"], brands: ["Names worth knowing", "Featured brands"],
    deal: ["On offer", "Everyday finds, better prices.", "Discover practical picks for your home, travel and everyday routine.", "Explore the edit"],
    accessories: ["The finishing layer", "Accessories", "Small upgrades that make your everyday setup feel complete."],
    why: ["Confidence, built in", "Why people choose us"], testimonials: ["From the community", "Loved after unboxing"],
    common: { viewAll: "View all", quickAddFeedback: "Added to your cart.", retry: "Try again", loading: "Loading products" },
    benefits: [
      { key: "quality", icon: "shield", title: "Verified quality", description: "See product details, availability and pricing before you order." },
      { key: "delivery", icon: "truck", title: "Fast nationwide delivery", description: "Careful, trackable delivery designed for customers across Bangladesh." },
      { key: "support", icon: "message", title: "Human support", description: "Real guidance before and after your purchase—without the runaround." },
      { key: "packaging", icon: "package", title: "Easy peace of mind", description: "Transparent policies and secure packaging from checkout to unboxing." },
    ],
    trustItems: [
      { key: "quality", icon: "shield", title: "Quality products", description: "Shop everyday essentials across departments." },
      { key: "support", icon: "message", title: "Customer support", description: "Get help with products or an order." },
      { key: "delivery", icon: "truck", title: "Nationwide delivery", description: "Delivery inside and outside Dhaka." },
      { key: "checkout", icon: "check", title: "Secure checkout", description: "See payment options and your total before ordering." },
    ],
  },
  bn: {
    heroEyebrow: "দৈনন্দিন জীবনের পছন্দের পণ্য", heroTitle: "ছোট পরিবর্তন,", heroAccent: "আরও সুন্দর দিন।",
    heroBody: "ঘর, ব্যক্তিগত যত্ন, শীতের পোশাক, ফিটনেস, ভ্রমণ ও গাড়ির দরকারি পণ্য এক জায়গায়।",
    shop: "কালেকশন দেখুন",
    featured: ["সম্পাদকের পছন্দ", "বাছাই করা পণ্য", "বিভিন্ন ক্যাটাগরি থেকে বাছাই করা পণ্য দেখুন।"],
    arrivals: ["এইমাত্র এসেছে", "নতুন কালেকশন", "দোকানের নতুন পণ্য দেখুন।"],
    best: ["ক্রেতাদের প্রিয়", "বেস্ট সেলার", "যে ডিভাইসগুলো বারবার সেরা প্রমাণিত।"],
    trending: ["এখন আলোচনায়", "ট্রেন্ডিং পণ্য", "এই মুহূর্তের সবচেয়ে আকর্ষণীয় গ্যাজেট।"],
    flash: ["সীমিত সময়ের মূল্য", "ফ্ল্যাশ ডিল", "অল্প সময়ের জন্য প্রিমিয়াম প্রযুক্তিতে বিশেষ মূল্য।"],
    categories: ["পণ্যের বিভাগ", "ক্যাটাগরি অনুযায়ী কিনুন"], brands: ["আস্থার নাম", "ফিচার্ড ব্র্যান্ড"],
    deal: ["বিশেষ অফার", "দরকারি পণ্য, সাশ্রয়ী দাম।", "ঘর, ভ্রমণ ও দৈনন্দিন জীবনের দরকারি পণ্য দেখুন।", "এডিট দেখুন"],
    accessories: ["শেষ ছোঁয়া", "অ্যাক্সেসরিজ", "ছোট আপগ্রেড, যা আপনার প্রতিদিনের সেটআপকে পূর্ণ করে।"],
    why: ["নিশ্চয়তা, শুরু থেকেই", "কেন আমাদের বেছে নেবেন"], testimonials: ["আমাদের কমিউনিটি", "আনবক্সিংয়ের পরও প্রিয়"],
    common: { viewAll: "সব দেখুন", quickAddFeedback: "কার্টে যোগ হয়েছে।", retry: "আবার চেষ্টা করুন", loading: "পণ্য লোড হচ্ছে" },
    benefits: [
      { key: "quality", icon: "shield", title: "যাচাইকৃত মান", description: "অরিজিনাল পণ্য ও পরিষ্কার ওয়ারেন্টি তথ্যসহ প্রতিটি ডিভাইস বাছাই করা।" },
      { key: "delivery", icon: "truck", title: "দ্রুত দেশব্যাপী ডেলিভারি", description: "বাংলাদেশজুড়ে যত্নসহ ট্র্যাকযোগ্য ডেলিভারি।" },
      { key: "support", icon: "message", title: "মানবিক সহায়তা", description: "কেনার আগে ও পরে বাস্তব মানুষের কাছ থেকে কার্যকর সহায়তা।" },
      { key: "packaging", icon: "package", title: "নিশ্চিন্ত কেনাকাটা", description: "স্বচ্ছ নীতি ও নিরাপদ প্যাকেজিং, চেকআউট থেকে আনবক্সিং পর্যন্ত।" },
    ],
    trustItems: [
      { key: "quality", icon: "shield", title: "মানসম্মত পণ্য", description: "প্রতিদিনের দরকারি পণ্য এক জায়গায়।" },
      { key: "support", icon: "message", title: "গ্রাহক সহায়তা", description: "পণ্য বা অর্ডার নিয়ে সাহায্য নিন।" },
      { key: "delivery", icon: "truck", title: "দেশব্যাপী ডেলিভারি", description: "ঢাকার ভিতরে ও বাইরে ডেলিভারি।" },
      { key: "checkout", icon: "check", title: "নিরাপদ চেকআউট", description: "অর্ডারের আগে পেমেন্টের অপশন ও মোট খরচ দেখুন।" },
    ],
  },
} as const satisfies Record<WebsiteLocale, object>;
