// DEDUPEGUARD - ADMIN AUTH HELPERS (server side, Vercel Functions)
// Files in folders starting with "_" are not exposed as routes by Vercel.

const crypto = require("crypto");

const TOKEN_HOURS = 8;

// Default admin account (used when no environment variables are set in Vercel).
// Only the SHA-256 hash of the default password is stored here, never the password itself.
// To change the login, set ADMIN_USERNAME and ADMIN_PASSWORD in Vercel → Settings → Environment Variables.
const DEFAULT_USERNAME = "dedupeadmin";
const DEFAULT_PASSWORD_SHA256 = "b10ddbf407725c82d8ca6511540017084b9de37471e55cd1393287e52f62f466";

function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function getSecret() {
  return process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || `dedupeguard-${DEFAULT_PASSWORD_SHA256}`;
}

function checkCredentials(username, password) {
  const expectedUser = process.env.ADMIN_USERNAME || DEFAULT_USERNAME;
  const userOk = safeEqual(String(username || "").trim(), expectedUser);
  const passOk = process.env.ADMIN_PASSWORD
    ? safeEqual(String(password || ""), process.env.ADMIN_PASSWORD)
    : safeEqual(sha256(password || ""), DEFAULT_PASSWORD_SHA256);
  return userOk && passOk;
}

function sign(payload, secret) {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

// Compare two strings in constant time (prevents timing attacks)
function safeEqual(a, b) {
  const hashA = crypto.createHash("sha256").update(String(a)).digest();
  const hashB = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function createToken(secret, now = Date.now()) {
  const exp = now + TOKEN_HOURS * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp })).toString("base64url");
  return { token: `${payload}.${sign(payload, secret)}`, exp };
}

function verifyToken(token, secret, now = Date.now()) {
  if (!token || !secret || typeof token !== "string") return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (!safeEqual(signature, sign(payload, secret))) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.role !== "admin" || typeof data.exp !== "number" || data.exp < now) return null;
    return data;
  } catch (error) {
    return null;
  }
}

function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch (error) {
      return {};
    }
  }
  return {};
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

module.exports = { TOKEN_HOURS, DEFAULT_USERNAME, getSecret, checkCredentials, sign, safeEqual, createToken, verifyToken, readJsonBody, sendJson };
