// DEDUPEGUARD - SUMOPOD PAYMENT HELPERS (server side, Vercel Functions)
// Docs: https://sumopod.com — payment gateway, QRIS.
// Files in folders starting with "_" are not exposed as routes by Vercel.

"use strict";

const crypto = require("crypto");

const DEFAULT_BASE_URL = "https://api-pay-sandbox.sumopod.com/api/v1";

class PaymentError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.publicMessage = message;
  }
}

function getMode() {
  return String(process.env.SUMOPOD_MODE || "sandbox").toLowerCase() === "live" ? "live" : "sandbox";
}

function getBaseUrl() {
  const baseUrl = String(process.env.SUMOPOD_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
  if (!baseUrl.startsWith("https://")) {
    throw new PaymentError(500, "Konfigurasi SUMOPOD_BASE_URL tidak aman.");
  }
  return baseUrl;
}

function getConfig() {
  const apiKey = String(process.env.SUMOPOD_API_KEY || "").trim();
  if (!apiKey) {
    throw new PaymentError(503, "SUMOPOD_API_KEY belum diatur di server, jadi checkout memakai mode demo.");
  }

  return { apiKey, baseUrl: getBaseUrl() };
}

function isConfigured() {
  try {
    getConfig();
    return true;
  } catch (error) {
    return false;
  }
}

function getOrigin(req) {
  if (process.env.SITE_URL) {
    try {
      const parsed = new URL(process.env.SITE_URL);
      return parsed.origin + parsed.pathname.replace(/\/+$/, "");
    } catch (error) {
      throw new PaymentError(500, "Konfigurasi SITE_URL tidak valid.");
    }
  }

  const headers = (req && req.headers) || {};
  const hostHeader = headers["x-forwarded-host"] || headers.host;
  if (!hostHeader) throw new PaymentError(400, "Host permintaan tidak ditemukan.");

  const host = String(hostHeader).split(",")[0].trim();
  const protoHeader = headers["x-forwarded-proto"] || "https";
  let proto = String(protoHeader).split(",")[0].trim();

  const isLocal = host === "localhost" || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
  if (!isLocal && proto === "http") proto = "https";

  return proto + "://" + host;
}

function buildOrderId() {
  return "DG-" + Date.now() + "-" + crypto.randomBytes(4).toString("hex").toUpperCase();
}

async function sumopodRequest(apiPath, options) {
  const { apiKey, baseUrl } = getConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(baseUrl + apiPath, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": apiKey
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });

    const text = await response.text();
    let payload = {};
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch (error) {
        payload = {};
      }
    }

    if (!response.ok) {
      throw new PaymentError(
        response.status >= 500 ? 502 : 400,
        "Sumopod menolak permintaan pembayaran (HTTP " + response.status + "). Periksa API Key dan mode Sandbox."
      );
    }

    return payload;
  } catch (error) {
    if (error instanceof PaymentError) throw error;
    throw new PaymentError(502, "Gagal menghubungi layanan pembayaran Sumopod.");
  } finally {
    clearTimeout(timer);
  }
}

// order: { plan, billing, order: hasil calculateOrder(...) }
async function createPayment(input, req) {
  const { plan, billing, order } = input;
  const orderId = buildOrderId();
  const origin = getOrigin(req);
  const successUrl = origin + "/payment-success.html?order_id=" + encodeURIComponent(orderId);
  const cancelUrl = origin + "/checkout.html";

  const payload = await sumopodRequest("/payments", {
    method: "POST",
    body: {
      order_id: orderId,
      amount: order.total,
      currency: "IDR",
      payment_method_type_code: "QRIS",
      expires_in_hours: 24,
      success_return_url: successUrl,
      cancel_return_url: cancelUrl
    }
  });

  const paymentLinkUrl = payload.payment_link_url || payload.payment_link || payload.checkout_url || payload.url;
  if (!paymentLinkUrl || !String(paymentLinkUrl).startsWith("https://")) {
    throw new PaymentError(502, "Tautan pembayaran dari Sumopod tidak valid.");
  }

  return {
    orderId,
    paymentId: payload.payment_id || null,
    planId: plan,
    billing,
    amount: order.total,
    currency: "IDR",
    status: payload.status || "pending",
    paymentLinkUrl: String(paymentLinkUrl),
    expiresAt: payload.expires_at || null
  };
}

function unwrapPayment(payload, orderId) {
  let record = payload;
  if (record && typeof record === "object" && record.data) record = record.data;

  if (Array.isArray(record)) {
    return record.find((item) => item && (!orderId || item.order_id === orderId)) || {};
  }

  if (record && typeof record === "object" && record.payment && typeof record.payment === "object") {
    return record.payment;
  }

  return record && typeof record === "object" ? record : {};
}

function pickStatus(record) {
  if (!record || typeof record !== "object") return "";
  const candidates = [record.status, record.payment_status, record.state, record.data && record.data.status];
  for (let i = 0; i < candidates.length; i += 1) {
    if (typeof candidates[i] === "string" && candidates[i].trim()) return candidates[i].trim();
  }
  return "";
}

function isPaidStatus(status) {
  const value = String(status || "").toLowerCase();
  return ["paid", "completed", "success", "succeeded", "settled"].indexOf(value) !== -1;
}

function pickPaidAt(record) {
  if (!record || typeof record !== "object") return null;
  return record.paid_at || record.paidAt || record.completed_at || record.completedAt || null;
}

// Endpoint publik Sumopod: status pembayaran berdasarkan payment_id (UUID).
// GET {base}/public/payments/{payment_id}/status -> { status, order_id, amount, ... }
async function readPublicStatus(paymentId) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(
      getBaseUrl() + "/public/payments/" + encodeURIComponent(paymentId) + "/status",
      { headers: { Accept: "application/json" }, signal: controller.signal }
    );
    if (!response.ok) return null;
    const payload = await response.json();
    const status = pickStatus(payload);
    if (!status) return null;
    return {
      status,
      paid: isPaidStatus(status),
      verified: true,
      paidAt: pickPaidAt(payload),
      amount: payload.amount || null
    };
  } catch (error) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function readPaymentStatus(orderId, paymentId) {
  // Sumopod Managed Payment tidak punya GET /payments/{id} ber-API-key (404).
  // Status dicek lewat endpoint publik dengan payment_id dari respons checkout.
  if (paymentId) {
    const publicResult = await readPublicStatus(paymentId);
    if (publicResult) return publicResult;
  }

  const attempts = [];
  if (paymentId) attempts.push("/payments/" + encodeURIComponent(paymentId));
  if (orderId) attempts.push("/payments?order_id=" + encodeURIComponent(orderId));

  for (let i = 0; i < attempts.length; i += 1) {
    try {
      const payload = await sumopodRequest(attempts[i], { method: "GET" });
      const record = unwrapPayment(payload, orderId);
      const status = pickStatus(record) || pickStatus(payload);

      return {
        status: status || "unknown",
        paid: isPaidStatus(status),
        verified: Boolean(status),
        paidAt: pickPaidAt(record) || pickPaidAt(payload),
        amount: record.amount || payload.amount || null
      };
    } catch (error) {
      if (error instanceof PaymentError && error.statusCode === 400) continue;
      if (error instanceof PaymentError && error.statusCode === 503) throw error;
    }
  }

  return { status: "unknown", paid: false, verified: false, paidAt: null, amount: null };
}

module.exports = {
  DEFAULT_BASE_URL,
  PaymentError,
  getMode,
  getConfig,
  isConfigured,
  createPayment,
  readPaymentStatus,
  isPaidStatus
};
