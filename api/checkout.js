// POST /api/checkout
// Body: { plan: "pro" | "team", billing: "monthly" | "yearly", promoCode, buyer: { name, email, phone, company, city } }
// Harga dihitung di server dengan calculateOrder (plans.js). Amount dari browser diabaikan.
// Butuh environment: SUMOPOD_API_KEY, SUMOPOD_BASE_URL (opsional), SUMOPOD_MODE (opsional).

"use strict";

const { calculateOrder, PLANS } = require("../plans.js");
const { PaymentError, getMode, isConfigured, createPayment } = require("./_lib/sumopod");
const { readJsonBody, sendJson } = require("./_lib/auth");

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    const debug = Object.keys(process.env)
      .filter(key => /SUM|POD|API_KEY|MODE/i.test(key))
      .map(key => key + ":" + String(process.env[key] || "").length);
    return sendJson(res, 200, { ok: true, configured: isConfigured(), mode: getMode(), debug });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return sendJson(res, 405, { ok: false, message: "Metode tidak diizinkan." });
  }

  try {
    const body = readJsonBody(req);
    const plan = clean(body.plan).toLowerCase();
    const billing = clean(body.billing).toLowerCase();

    if (!PLANS[plan] || plan === "free") {
      throw new PaymentError(400, "Paket pembayaran tidak ditemukan.");
    }
    if (billing !== "monthly" && billing !== "yearly") {
      throw new PaymentError(400, "Siklus tagihan tidak valid.");
    }

    const promoCode = clean(body.promoCode).toUpperCase();
    const buyerInput = body.buyer && typeof body.buyer === "object" ? body.buyer : {};
    const buyer = {
      name: clean(buyerInput.name),
      email: clean(buyerInput.email),
      phone: clean(buyerInput.phone),
      company: clean(buyerInput.company),
      city: clean(buyerInput.city)
    };

    if (buyer.name.length < 3) throw new PaymentError(400, "Nama pembeli belum lengkap.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(buyer.email)) throw new PaymentError(400, "Email pembeli tidak valid.");
    if (!buyer.phone) throw new PaymentError(400, "Nomor pembeli belum lengkap.");

    // Harga resmi: selalu dari plans.js di server, bukan dari body.amount.
    const order = calculateOrder(plan, billing, promoCode);

    const result = await createPayment({ plan, billing, order }, req);

    return sendJson(res, 200, {
      ok: true,
      mode: getMode(),
      orderId: result.orderId,
      paymentId: result.paymentId,
      paymentLinkUrl: result.paymentLinkUrl,
      plan,
      billing,
      promoCode: order.promo ? promoCode : "",
      subtotal: order.subtotal,
      discount: order.discount,
      tax: order.tax,
      amount: order.total,
      status: result.status,
      expiresAt: result.expiresAt
    });
  } catch (error) {
    const status = error instanceof PaymentError ? error.statusCode : 500;
    const message = error instanceof PaymentError ? error.publicMessage : "Checkout belum dapat diproses.";
    return sendJson(res, status, { ok: false, message });
  }
};
