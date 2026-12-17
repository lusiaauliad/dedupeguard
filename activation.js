// DEDUPEGUARD - HALAMAN AKTIFKAN KODE (WAJIB LOGIN, STATUS DARI SUPABASE)

const $ = selector => document.querySelector(selector);

const form = $("#activateForm");
const input = $("#activationCode");
const message = $("#activateMessage");
const button = $("#activateButton");
const successCard = $("#activationSuccess");
const receiptLink = $("#receiptLink");
const changeCodeButton = $("#changeCodeButton");

let currentSession = null;

function showError(text) {
  message.textContent = text;
}

function formatDate(value) {
  return new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

function isActiveRow(row) {
  return Boolean(row && row.expires_at && new Date(row.expires_at).getTime() > Date.now());
}

function activatePlan(planId, billing, activatedAt, expiresAt) {
  const plan = PLANS[planId];
  if (!plan || (billing !== "monthly" && billing !== "yearly")) {
    showError("Kode aktivasi tidak valid.");
    return null;
  }

  const now = new Date(activatedAt || Date.now());
  const expires = new Date(expiresAt || now.getTime() + (billing === "yearly" ? 365 : 30) * 24 * 60 * 60 * 1000);
  const orderId = "DG-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const total = billing === "yearly" ? plan.yearly : plan.monthly;

  setSubscription({
    plan: planId,
    billing,
    orderId,
    activatedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    source: "supabase"
  });

  const orders = safeStorageGet(ORDERS_KEY, []);
  orders.unshift({
    orderId,
    date: now.toISOString(),
    plan: planId,
    billing,
    name: (currentSession && currentSession.user && currentSession.user.email) || "Pembeli Lynk.id",
    email: (currentSession && currentSession.user && currentSession.user.email) || "",
    phone: "",
    company: "",
    city: "",
    method: "lynk",
    methodLabel: "Lynk.id",
    promoCode: "",
    subtotal: total,
    discount: 0,
    total,
    status: "paid"
  });
  safeStorageSet(ORDERS_KEY, orders);

  return { plan, billing, orderId, expiresAt: expires };
}

function showActive(row, orderId) {
  const plan = PLANS[row.plan] || { name: row.plan };
  const email = currentSession && currentSession.user ? currentSession.user.email : "";
  $("#activationSummary").textContent =
    `Paket ${plan.name} (${row.period === "yearly" ? "tahunan" : "bulanan"}) aktif sampai ` +
    `${formatDate(row.expires_at)}` + (email ? ` untuk akun ${email}` : "") + ". Tidak diperpanjang otomatis.";
  if (orderId) {
    receiptLink.hidden = false;
    receiptLink.href = `payment-success.html?order=${encodeURIComponent(orderId)}`;
  } else {
    receiptLink.hidden = true;
  }
  form.hidden = true;
  successCard.hidden = false;
}

function showForm() {
  successCard.hidden = true;
  form.hidden = false;
  input.focus();
}

async function refreshStatus() {
  const row = await DedupeAuth.getSubscriptionRow();
  if (isActiveRow(row)) {
    showActive(row, null);
  } else {
    showForm();
  }
}

(async function initPage() {
  try {
    currentSession = await DedupeAuth.requireLogin("activation.html");
  } catch (error) {
    showError(error.message || "Login belum tersedia di server.");
    button.disabled = true;
    return;
  }
  if (!currentSession) return;
  await refreshStatus();
})();

changeCodeButton.addEventListener("click", () => {
  showError("");
  input.value = "";
  showForm();
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const code = input.value.trim();
  showError("");

  if (!code) {
    showError("Masukkan kode aktivasi.");
    input.focus();
    return;
  }

  button.disabled = true;
  button.textContent = "Memeriksa kode...";

  try {
    const token = await DedupeAuth.getAccessToken();
    if (!token) {
      DedupeAuth.redirectToLogin("activation.html");
      return;
    }

    const response = await fetch("/api/activate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ code })
    });
    const data = await response.json().catch(() => ({}));

    if (response.status === 401 && /sesi|masuk/i.test(data.error || "")) {
      DedupeAuth.redirectToLogin("activation.html");
      return;
    }

    if (!response.ok || !data.ok) {
      showError(data.error || "Kode aktivasi tidak valid.");
      return;
    }

    const activated = activatePlan(data.plan, data.billing, data.activatedAt, data.expiresAt);
    if (!activated) return;

    const row = await DedupeAuth.syncSubscription();
    if (isActiveRow(row)) {
      showActive(row, activated.orderId);
    } else {
      showActive({ plan: data.plan, period: data.billing, expires_at: activated.expiresAt.toISOString() }, activated.orderId);
    }
  } catch (error) {
    showError("Tidak bisa menghubungi server. Coba lagi.");
  } finally {
    button.disabled = false;
    button.textContent = "Aktifkan Paket";
  }
});
