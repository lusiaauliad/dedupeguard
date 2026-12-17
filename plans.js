// DEDUPEGUARD - SHARED PLAN & SUBSCRIPTION HELPERS
// Used by index.html and checkout.html

const PLANS = {
  free: {
    id: "free",
    name: "Gratis",
    monthly: 0,
    yearly: 0,
    fileLimit: 10,
    historyLimit: 1,
    duplicatePreviewLimit: 3,
    lynk: {},
    features: [
      "Maksimal 10 file per pemindaian",
      "1 riwayat pemindaian terakhir",
      "3 duplikat teratas (ringkasan tetap lengkap)",
      "Deteksi duplikat SHA-256"
    ]
  },
  pro: {
    id: "pro",
    name: "Pro",
    monthly: 49000,
    yearly: 470000,
    fileLimit: Infinity,
    historyLimit: Infinity,
    duplicatePreviewLimit: Infinity,
    // Link Lynk.id per periode. Isi link tahunan di sini kalau produknya sudah tersedia.
    lynk: {
      monthly: "https://lynk.id/lusiaaulia/qqxr00934ql7",
      yearly: ""
    },
    features: ["File tanpa batas per pemindaian", "Pindai satu folder sekaligus", "Ekspor laporan CSV", "Asisten AI dengan konteks hasil scan"]
  },
  team: {
    id: "team",
    name: "Tim",
    monthly: 149000,
    yearly: 1430000,
    fileLimit: Infinity,
    historyLimit: Infinity,
    duplicatePreviewLimit: Infinity,
    lynk: {
      monthly: "",
      yearly: ""
    },
    features: ["Semua fitur Pro", "Hingga 5 anggota tim", "Faktur untuk bisnis"]
  }
};

const PROMO_CODES = {
  HEMAT20: { type: "percent", value: 20, label: "diskon 20%" },
  DEDUPE10: { type: "percent", value: 10, label: "diskon 10%" },
  WELCOME25K: { type: "fixed", value: 25000, label: "potongan Rp25.000" }
};

const SUBSCRIPTION_KEY = "dedupeguard_subscription";
const ORDERS_KEY = "dedupeguard_orders";

function formatRupiah(amount) {
  return "Rp" + Math.round(amount).toLocaleString("id-ID");
}

function safeStorageGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function safeStorageSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

function getSubscription() {
  const sub = safeStorageGet(SUBSCRIPTION_KEY, null);
  if (!sub || !PLANS[sub.plan]) {
    return { plan: "free" };
  }
  if (sub.expiresAt && new Date(sub.expiresAt) < new Date()) {
    return { plan: "free", expired: true };
  }
  return sub;
}

function setSubscription(sub) {
  return safeStorageSet(SUBSCRIPTION_KEY, sub);
}

function cancelSubscription() {
  try {
    localStorage.removeItem(SUBSCRIPTION_KEY);
  } catch (error) {
    /* ignore */
  }
}

function getCurrentPlan() {
  return PLANS[getSubscription().plan] || PLANS.free;
}

function isPaidPlan() {
  return getSubscription().plan !== "free";
}

function calculateOrder(planId, billing, promoCode) {
  const plan = PLANS[planId] || PLANS.pro;
  const subtotal = billing === "yearly" ? plan.yearly : plan.monthly;
  const fullYearPrice = plan.monthly * 12;
  const yearlySaving = billing === "yearly" ? fullYearPrice - plan.yearly : 0;

  let discount = 0;
  const promo = (promoCode && PROMO_CODES[promoCode.toUpperCase()]) || null;
  if (promo) {
    discount = promo.type === "percent"
      ? Math.round(subtotal * promo.value / 100)
      : Math.min(promo.value, subtotal);
  }

  const total = Math.max(0, subtotal - discount);

  return { plan, billing, subtotal, yearlySaving, promo, discount, total };
}

function getLynkUrl(planId, billing) {
  const plan = PLANS[planId];
  return (plan && plan.lynk && plan.lynk[billing]) || "";
}

// File category helper (shared by scanner and analytics)
const FILE_CATEGORIES = {
  Images: ["jpg", "jpeg", "png", "gif", "webp", "heic", "bmp", "svg", "jfif", "tiff"],
  Videos: ["mp4", "mov", "avi", "mkv", "webm", "m4v"],
  Audio: ["mp3", "wav", "m4a", "aac", "flac", "ogg"],
  Documents: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "md", "odt", "rtf"],
  Archives: ["zip", "rar", "7z", "tar", "gz"],
  Code: ["js", "ts", "html", "css", "py", "java", "json", "xml", "php", "c", "cpp"]
};

function fileCategory(file) {
  const name = file.name || "";
  const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  for (const [category, extensions] of Object.entries(FILE_CATEGORIES)) {
    if (extensions.includes(ext)) return category;
  }
  return "Other";
}

// Allow Node.js tests (tests/*.test.cjs) to import these helpers
if (typeof module !== "undefined" && module.exports) {
  module.exports = { PLANS, PROMO_CODES, formatRupiah, calculateOrder, getLynkUrl, fileCategory };
}
