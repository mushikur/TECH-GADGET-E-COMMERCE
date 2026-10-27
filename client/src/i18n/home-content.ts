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
    heroEyebrow: "Designed technology · Delivered beautifully", heroTitle: "Future-ready tech,", heroAccent: "chosen with taste.",
    heroBody: "Discover elevated gadgets for work, play, and everything between—curated for performance, design, and the way you live now.",
    shop: "Shop the collection", deals: "Explore deals", heroNote: "Authentic tech. Human support. Nationwide delivery.",
    heroSignals: [["Curated", "gadget edit"], ["Live", "stock checks"], ["BD", "nationwide"]],
    featured: ["Editor’s selection", "Featured gadgets", "The devices our team would choose first."],
    arrivals: ["Just landed", "New arrivals", "Fresh technology, selected before the hype catches up."],
    best: ["Customer favourites", "Best sellers", "Proven performers people keep recommending."],
    trending: ["Now in rotation", "Trending products", "The gadgets earning attention right now."],
    flash: ["Limited-time pricing", "Flash deals", "Premium tech at a sharper price—for a short time."],
    categories: ["Find your setup", "Shop by category"], brands: ["Names worth knowing", "Featured brands"],
    deal: ["The tech edit", "Better gear. Better flow.", "A focused edit of devices that remove friction from your day—more power, better sound, cleaner setups.", "Explore the edit"],
    accessories: ["The finishing layer", "Accessories", "Small upgrades that make your everyday setup feel complete."],
    why: ["Confidence, built in", "Why people choose us"], testimonials: ["From the community", "Loved after unboxing"],
    newsletter: ["Stay ahead", "The good kind of inbox upgrade.", "New drops, thoughtful buying guides, and member-only pricing—sent occasionally.", "you@example.com", "Join the list"],
    subscribed: "You’re on the list. Welcome to what’s next.",
    common: { viewAll: "View all", quickAddFeedback: "Added to your cart.", wishlistAdded: "Saved to your wishlist.", wishlistRemoved: "Removed from your wishlist.", retry: "Try again", loading: "Loading products" },
    defaults: ["Smartphones", "Audio", "Computing", "Wearables", "Power & charging", "Accessories"],
    benefits: [
      { key: "quality", icon: "shield", title: "Verified quality", description: "Every device is sourced with authenticity and warranty clarity." },
      { key: "delivery", icon: "truck", title: "Fast nationwide delivery", description: "Careful, trackable delivery designed for customers across Bangladesh." },
      { key: "support", icon: "message", title: "Human support", description: "Real guidance before and after your purchase—without the runaround." },
      { key: "packaging", icon: "package", title: "Easy peace of mind", description: "Transparent policies and secure packaging from checkout to unboxing." },
    ],
    testimonialsItems: [
      { key: "nadia", icon: "star", title: "Nadia R.", description: "The whole experience felt considered—from choosing the right earbuds to the packaging at my door.", meta: "Verified customer · Dhaka" },
      { key: "rafi", icon: "star", title: "Rafi A.", description: "Clean information, no pressure, and genuinely useful support. This is how buying tech should feel.", meta: "Verified customer · Chattogram" },
      { key: "tahsina", icon: "star", title: "Tahsina M.", description: "My order arrived beautifully packed and exactly on time. The product guidance was spot on.", meta: "Verified customer · Sylhet" },
    ],
    trustItems: [
      { key: "authentic", icon: "shield", title: "Authentic products" }, { key: "delivery", icon: "truck", title: "Nationwide delivery" },
      { key: "checkout", icon: "check", title: "Secure checkout" }, { key: "packaging", icon: "box", title: "Protected packaging" },
    ],
  },
  bn: {
    heroEyebrow: "সুন্দরভাবে বাছাই করা প্রযুক্তি", heroTitle: "আগামীর প্রযুক্তি,", heroAccent: "রুচি দিয়ে বাছাই।",
    heroBody: "কাজ, বিনোদন ও প্রতিদিনের জীবনের জন্য পারফরম্যান্স ও ডিজাইন মিলিয়ে বাছাই করা প্রিমিয়াম গ্যাজেট।",
    shop: "কালেকশন দেখুন", deals: "অফার দেখুন", heroNote: "অরিজিনাল প্রযুক্তি। মানবিক সহায়তা। দেশজুড়ে ডেলিভারি।",
    heroSignals: [["বাছাই করা", "গ্যাজেট এডিট"], ["লাইভ", "স্টক যাচাই"], ["বাংলাদেশ", "দেশজুড়ে"]],
    featured: ["সম্পাদকের পছন্দ", "ফিচার্ড গ্যাজেট", "আমাদের দলের প্রথম পছন্দের ডিভাইস।"],
    arrivals: ["এইমাত্র এসেছে", "নতুন কালেকশন", "সবার আগে বাছাই করা নতুন প্রযুক্তি।"],
    best: ["ক্রেতাদের প্রিয়", "বেস্ট সেলার", "যে ডিভাইসগুলো বারবার সেরা প্রমাণিত।"],
    trending: ["এখন আলোচনায়", "ট্রেন্ডিং পণ্য", "এই মুহূর্তের সবচেয়ে আকর্ষণীয় গ্যাজেট।"],
    flash: ["সীমিত সময়ের মূল্য", "ফ্ল্যাশ ডিল", "অল্প সময়ের জন্য প্রিমিয়াম প্রযুক্তিতে বিশেষ মূল্য।"],
    categories: ["আপনার সেটআপ খুঁজুন", "ক্যাটাগরি অনুযায়ী কিনুন"], brands: ["আস্থার নাম", "ফিচার্ড ব্র্যান্ড"],
    deal: ["টেক এডিট", "ভালো গিয়ার। সহজ জীবন।", "প্রতিদিনের কাজকে দ্রুত, সুন্দর ও ঝামেলাহীন করে এমন ডিভাইসের নির্বাচিত কালেকশন।", "এডিট দেখুন"],
    accessories: ["শেষ ছোঁয়া", "অ্যাক্সেসরিজ", "ছোট আপগ্রেড, যা আপনার প্রতিদিনের সেটআপকে পূর্ণ করে।"],
    why: ["নিশ্চয়তা, শুরু থেকেই", "কেন আমাদের বেছে নেবেন"], testimonials: ["আমাদের কমিউনিটি", "আনবক্সিংয়ের পরও প্রিয়"],
    newsletter: ["এক ধাপ এগিয়ে থাকুন", "ইনবক্সে আসুক ভালো খবর।", "নতুন পণ্য, কেনাকাটার গাইড ও সদস্যদের বিশেষ মূল্য—মাঝে মাঝে।", "আপনার ইমেইল", "যুক্ত হোন"],
    subscribed: "আপনি তালিকায় যুক্ত হয়েছেন। স্বাগতম।",
    common: { viewAll: "সব দেখুন", quickAddFeedback: "কার্টে যোগ হয়েছে।", wishlistAdded: "উইশলিস্টে যোগ হয়েছে।", wishlistRemoved: "উইশলিস্ট থেকে সরানো হয়েছে।", retry: "আবার চেষ্টা করুন", loading: "পণ্য লোড হচ্ছে" },
    defaults: ["স্মার্টফোন", "অডিও", "কম্পিউটিং", "ওয়্যারেবল", "পাওয়ার ও চার্জিং", "অ্যাক্সেসরিজ"],
    benefits: [
      { key: "quality", icon: "shield", title: "যাচাইকৃত মান", description: "অরিজিনাল পণ্য ও পরিষ্কার ওয়ারেন্টি তথ্যসহ প্রতিটি ডিভাইস বাছাই করা।" },
      { key: "delivery", icon: "truck", title: "দ্রুত দেশব্যাপী ডেলিভারি", description: "বাংলাদেশজুড়ে যত্নসহ ট্র্যাকযোগ্য ডেলিভারি।" },
      { key: "support", icon: "message", title: "মানবিক সহায়তা", description: "কেনার আগে ও পরে বাস্তব মানুষের কাছ থেকে কার্যকর সহায়তা।" },
      { key: "packaging", icon: "package", title: "নিশ্চিন্ত কেনাকাটা", description: "স্বচ্ছ নীতি ও নিরাপদ প্যাকেজিং, চেকআউট থেকে আনবক্সিং পর্যন্ত।" },
    ],
    testimonialsItems: [
      { key: "nadia", icon: "star", title: "নাদিয়া আর.", description: "সঠিক ইয়ারবাড বাছাই থেকে দরজায় প্যাকেজ পৌঁছানো—পুরো অভিজ্ঞতাই যত্নশীল ছিল।", meta: "যাচাইকৃত ক্রেতা · ঢাকা" },
      { key: "rafi", icon: "star", title: "রাফি এ.", description: "পরিষ্কার তথ্য, কোনো চাপ নয়, আর সত্যিই কাজে লাগে এমন সহায়তা। প্রযুক্তি কেনা এমনই হওয়া উচিত।", meta: "যাচাইকৃত ক্রেতা · চট্টগ্রাম" },
      { key: "tahsina", icon: "star", title: "তাহসিনা এম.", description: "অর্ডারটি সুন্দরভাবে প্যাক করা ছিল এবং ঠিক সময়ে পৌঁছেছে। পরামর্শও একদম সঠিক ছিল।", meta: "যাচাইকৃত ক্রেতা · সিলেট" },
    ],
    trustItems: [
      { key: "authentic", icon: "shield", title: "অরিজিনাল পণ্য" }, { key: "delivery", icon: "truck", title: "দেশব্যাপী ডেলিভারি" },
      { key: "checkout", icon: "check", title: "নিরাপদ চেকআউট" }, { key: "packaging", icon: "box", title: "সুরক্ষিত প্যাকেজিং" },
    ],
  },
} as const satisfies Record<WebsiteLocale, object>;
