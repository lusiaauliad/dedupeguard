// DEDUPEGUARD - HALAMAN AKTIFKAN KODE

const $ = selector => document.querySelector(selector);

const form = $("#activateForm");
const input = $("#activationCode");
const message = $("#activateMessage");
const button = $("#activateButton");
const successCard = $("#activationSuccess");

function showError(text) {
  message.textContent = text;
}

function activatePlan(planId, billing) {
  const plan = PLANS[planId];
  if (!plan || (billing !== "monthly" && billing !== "yearly")) {
    showError("Kode aktivasi tidak valid.");
    return null;
  }

  const days = billing === "yearly" ? 365 : 30;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const orderId = "DG-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const total = billing === "yearly" ? plan.yearly : plan.monthly;

  setSubscription({
    plan: planId,
    billing,
    orderId,
    activatedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString()
  });

  const orders = safeStorageGet(ORDERS_KEY, []);
  orders.unshift({
    orderId,
    date: now.toISOString(),
    plan: planId,
    billing,
    name: "Pembeli Lynk.id",
    email: "",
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

  return { plan, billing, orderId, expiresAt };
}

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
    const response = await fetch("/api/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code })
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.ok) {
      showError(data.error || "Kode aktivasi tidak valid.");
      return;
    }

    const activated = activatePlan(data.plan, data.billing);
    if (!activated) return;

    form.hidden = true;
    successCard.hidden = false;
    $("#activationSummary").textContent =
      `Paket ${activated.plan.name} (${activated.billing === "yearly" ? "tahunan" : "bulanan"}) aktif sampai ` +
      `${activated.expiresAt.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}. ` +
      "Tidak diperpanjang otomatis.";
    $("#receiptLink").href = `payment-success.html?order=${encodeURIComponent(activated.orderId)}`;
  } catch (error) {
    showError("Tidak bisa menghubungi server. Coba lagi.");
  } finally {
    button.disabled = false;
    button.textContent = "Aktifkan Paket";
  }
});
