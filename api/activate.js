// POST /api/activate  { "code": "..." }  ->  { ok: true, plan, billing }
// Kode aktivasi disimpan di environment variable Vercel, tidak pernah ditulis di repo.

const { readJsonBody, sendJson, safeEqual } = require("./_lib/auth");

const CODE_ENV = [
  ["CODE_PRO_MONTHLY", "pro", "monthly"],
  ["CODE_PRO_YEARLY", "pro", "yearly"],
  ["CODE_TEAM_MONTHLY", "team", "monthly"],
  ["CODE_TEAM_YEARLY", "team", "yearly"]
];

const WRONG_CODE_DELAY_MS = 700;

function normalize(value) {
  return String(value == null ? "" : value).trim().toLowerCase();
}

function configuredCodes() {
  return CODE_ENV
    .map(([envName, plan, billing]) => ({ code: normalize(process.env[envName]), plan, billing }))
    .filter(entry => entry.code.length > 0);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { ok: false, error: "Metode tidak diizinkan." });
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

  return sendJson(res, 200, { ok: true, plan: match.plan, billing: match.billing });
};
