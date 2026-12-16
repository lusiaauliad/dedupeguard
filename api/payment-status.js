// GET /api/payment-status?order_id=DG-...
// Cek status pembayaran ke Sumopod. Dipakai payment-success.js sebelum mengaktifkan paket.

"use strict";

const { PaymentError, getMode, readPaymentStatus, getConfig } = require("./_lib/sumopod");
const { sendJson } = require("./_lib/auth");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { ok: false, message: "Metode tidak diizinkan." });
  }

  const query = req.query || {};
  const orderId = String(query.order_id || "").trim();
  const paymentId = String(query.payment_id || "").trim();

  if (!orderId) {
    return sendJson(res, 400, { ok: false, message: "order_id diperlukan." });
  }

  try {
    if (query.debug === "1") {
      const { apiKey, baseUrl } = getConfig();
      const paths = [
        "/payments/status/" + encodeURIComponent(orderId),
        "/payments/" + encodeURIComponent(orderId) + "/status",
        "/payments/" + encodeURIComponent(orderId),
        "/payments/" + encodeURIComponent(paymentId || orderId) + "/status",
        "/payment-status?order_id=" + encodeURIComponent(orderId),
        "/payments/status?order_id=" + encodeURIComponent(orderId),
        "/payments"
      ].filter(Boolean);
      const out = [];
      for (const apiPath of paths) {
        const r = await fetch(baseUrl + apiPath, { headers: { "Content-Type": "application/json", "X-Api-Key": apiKey } });
        const t = await r.text();
        out.push({ apiPath, http: r.status, body: t.slice(0, 700) });
      }
      return sendJson(res, 200, { ok: true, debug: out });
    }
    const result = await readPaymentStatus(orderId, paymentId);
    return sendJson(res, 200, Object.assign({ ok: true, orderId, mode: getMode() }, result));
  } catch (error) {
    if (error instanceof PaymentError && error.statusCode === 503) {
      return sendJson(res, 503, {
        ok: false,
        status: "unknown",
        paid: false,
        verified: false,
        message: error.publicMessage
      });
    }
    return sendJson(res, 502, {
      ok: false,
      status: "unknown",
      paid: false,
      verified: false,
      message: "Status pembayaran belum dapat diverifikasi."
    });
  }
};
