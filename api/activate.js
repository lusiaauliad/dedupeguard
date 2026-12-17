// POST /api/activate  { "code": "..." }  dengan header Authorization: Bearer <access_token>
// Wajib login (Supabase). Kode aktivasi disimpan di environment variable Vercel.
// Service role key hanya dipakai di server untuk menulis tabel subscriptions/redemptions.

const crypto = require("crypto");
const { readJsonBody, sendJson, safeEqual } = require("./_lib/auth");
const supabase = require("./_lib/supabase");

const CODE_ENV = [
  ["CODE_PRO_MONTHLY", "pro", "monthly"],
  ["CODE_PRO_YEARLY", "pro", "yearly"],
  ["CODE_TEAM_MONTHLY", "team", "monthly"],
  ["CODE_TEAM_YEARLY", "team", "yearly"]
];

const WRONG_CODE_DELAY_MS = 700;
const DAY_MS = 24 * 60 * 60 * 1000;

function normalize(value) {
  return String(value == null ? "" : value).trim().toLowerCase();
}

function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function configuredCodes() {
  return CODE_ENV
    .map(([envName, plan, billing]) => ({ code: normalize(process.env[envName]), plan, billing }))
    .filter(entry => entry.code.length > 0);
}

function bearerToken(req) {
  const header = (req.headers && (req.headers.authorization || req.headers.Authorization)) || "";
  const match = /^Bearer\s+(.+)$/i.exec(String(header).trim());
  return match ? match[1].trim() : "";
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { ok: false, error: "Metode tidak diizinkan." });
  }

  const token = bearerToken(req);
  if (!token) {
    return sendJson(res, 401, { ok: false, error: "Masuk dulu untuk mengaktifkan kode." });
  }

  if (!supabase.isConfigured()) {
    return sendJson(res, 503, { ok: false, error: "Layanan akun belum diatur di server." });
  }

  let user = null;
  try {
    user = await supabase.getUser(token);
  } catch (error) {
    user = null;
  }
  if (!user) {
    return sendJson(res, 401, { ok: false, error: "Sesi login tidak valid. Silakan masuk lagi." });
  }

  const body = readJsonBody(req);
  const code = normalize(typeof body.code === "string" ? body.code : "");

  if (!code) {
    return sendJson(res, 400, { ok: false, error: "Masukkan kode aktivasi." });
  }

  const codes = configuredCodes();
  if (!codes.length) {
    return sendJson(res, 503, { ok: false, error: "Kode aktivasi belum diatur di server." });
  }

  let match = null;
  for (const entry of codes) {
    if (safeEqual(code, entry.code)) match = entry;
  }
  if (!match) {
    await new Promise(resolve => setTimeout(resolve, WRONG_CODE_DELAY_MS));
    return sendJson(res, 401, { ok: false, error: "Kode aktivasi tidak valid." });
  }

  const codeHash = sha256(code);
  const days = match.billing === "yearly" ? 365 : 30;
  const now = new Date();

  try {
    const existing = await supabase.findRedemption(codeHash);
    if (existing && existing.user_id !== user.id) {
      return sendJson(res, 409, { ok: false, error: "Kode ini sudah dipakai akun lain." });
    }

    const subscription = await supabase.getSubscription(user.id);

    if (existing) {
      // Akun yang sama: idempoten. Jangan perpanjang kalau paket masih aktif.
      const stillActive = subscription && subscription.expires_at &&
        new Date(subscription.expires_at).getTime() > now.getTime() &&
        subscription.plan === match.plan && subscription.period === match.billing;
      if (stillActive) {
        return sendJson(res, 200, {
          ok: true,
          plan: subscription.plan,
          billing: subscription.period,
          activatedAt: subscription.activated_at,
          expiresAt: subscription.expires_at,
          repeated: true
        });
      }
    } else {
      try {
        await supabase.insertRedemption({
          code_hash: codeHash,
          user_id: user.id,
          plan: match.plan,
          period: match.billing,
          redeemed_at: now.toISOString()
        });
      } catch (error) {
        if (error.status === 409) {
          const raced = await supabase.findRedemption(codeHash);
          if (raced && raced.user_id !== user.id) {
            return sendJson(res, 409, { ok: false, error: "Kode ini sudah dipakai akun lain." });
          }
        } else {
          throw error;
        }
      }
    }

    const expiresAt = new Date(now.getTime() + days * DAY_MS).toISOString();
    const saved = await supabase.upsertSubscription({
      user_id: user.id,
      plan: match.plan,
      period: match.billing,
      activated_at: now.toISOString(),
      expires_at: expiresAt
    });

    return sendJson(res, 200, {
      ok: true,
      plan: match.plan,
      billing: match.billing,
      activatedAt: (saved && saved.activated_at) || now.toISOString(),
      expiresAt: (saved && saved.expires_at) || expiresAt
    });
  } catch (error) {
    return sendJson(res, 500, { ok: false, error: "Gagal menyimpan aktivasi. Coba lagi." });
  }
};
