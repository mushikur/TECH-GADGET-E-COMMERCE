export const messages = {
  en: {
    nav: {
      home: "Home",
      explore: "Explore",
      shop: "Shop",
      categories: "Categories",
      deals: "Deals",
      account: "Account",
      wishlist: "Wishlist",
      cart: "Cart",
      designSystem: "Design system",
      menu: "Open menu",
    },
    hero: {
      eyebrow: "Phase 02 · The visual language",
      title: "Good technology deserves great design.",
      body: "A considered system for what comes next. Warm edges, effortless interactions, and the kind of detail you feel before you notice.",
      action: "Explore the design system",
      aside: "Designed for what’s next",
      detail: "A flexible foundation for a more thoughtful way to shop technology.",
    },
    status: {
      label: "Platform status",
      checking: "Checking API health…",
      online: "API foundation is online",
      offline: "API is not connected yet",
    },
    common: {
      language: "বাংলা",
      loading: "Loading…",
      retry: "Try again",
      theme: "Switch color theme",
    },
    showcase: {
      eyebrow: "Built with intention",
      title: "One visual system. Every touchpoint.",
      body: "A practical set of tokens, components, and motion rules for storefront and future admin experiences.",
      palette: "The palette",
      components: "Components",
      typography: "Typography",
    },
    notFound: {
      title: "This page is off the grid.",
      body: "The address may have changed or the page has not been built yet.",
      action: "Return home",
    },
    footer: {
      note: "Thoughtful tech, from first impression onward.",
      tagline: "Curated technology for a more considered everyday.",
      shop: "Shop",
      company: "Company",
      support: "Support",
      rights: "All rights reserved.",
    },
  },
  bn: {
    nav: {
      home: "হোম",
      explore: "এক্সপ্লোর",
      shop: "শপ",
      categories: "ক্যাটাগরি",
      deals: "অফার",
      account: "অ্যাকাউন্ট",
      wishlist: "উইশলিস্ট",
      cart: "কার্ট",
      designSystem: "ডিজাইন সিস্টেম",
      menu: "মেনু খুলুন",
    },
    hero: {
      eyebrow: "ধাপ ০২ · ডিজাইনের ভাষা",
      title: "ভালো প্রযুক্তি সুন্দর ডিজাইনের দাবিদার।",
      body: "আগামীর জন্য ভেবেচিন্তে তৈরি একটি ডিজাইন সিস্টেম। উষ্ণ রং, সহজ ব্যবহার এবং ছোট ছোট যত্নশীল বিবরণ।",
      action: "ডিজাইন সিস্টেম দেখুন",
      aside: "আগামীর জন্য ডিজাইন",
      detail: "প্রযুক্তি কেনাকাটাকে আরও সুন্দর করার নমনীয় ভিত্তি।",
    },
    status: {
      label: "প্ল্যাটফর্ম স্ট্যাটাস",
      checking: "এপিআই স্ট্যাটাস দেখা হচ্ছে…",
      online: "এপিআই ফাউন্ডেশন চালু আছে",
      offline: "এপিআই এখনো সংযুক্ত নয়",
    },
    common: {
      language: "English",
      loading: "লোড হচ্ছে…",
      retry: "আবার চেষ্টা করুন",
      theme: "রঙের থিম বদলান",
    },
    showcase: {
      eyebrow: "যত্ন নিয়ে তৈরি",
      title: "এক ডিজাইন সিস্টেম। প্রতিটি অভিজ্ঞতায়।",
      body: "স্টোরফ্রন্ট ও ভবিষ্যৎ অ্যাডমিন অভিজ্ঞতার জন্য টোকেন, কম্পোনেন্ট এবং অ্যানিমেশনের নিয়ম।",
      palette: "রঙের বিন্যাস",
      components: "কম্পোনেন্ট",
      typography: "টাইপোগ্রাফি",
    },
    notFound: {
      title: "এই পেজটি খুঁজে পাওয়া যায়নি।",
      body: "ঠিকানাটি পরিবর্তিত হতে পারে অথবা পেজটি এখনো তৈরি হয়নি।",
      action: "হোমে ফিরুন",
    },
    footer: {
      note: "প্রথম দেখাতেই যত্নশীল প্রযুক্তির অভিজ্ঞতা।",
      tagline: "আরও সুন্দর প্রতিদিনের জন্য বাছাই করা প্রযুক্তি।",
      shop: "শপ",
      company: "কোম্পানি",
      support: "সহায়তা",
      rights: "সর্বস্বত্ব সংরক্ষিত।",
    },
  },
} as const;

export type Locale = keyof typeof messages;
export type MessageCatalog = {
  [Section in keyof (typeof messages)["en"]]: {
    [Message in keyof (typeof messages)["en"][Section]]: string;
  };
};

