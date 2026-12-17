// DEDUPEGUARD - SUPABASE SERVER HELPERS (Vercel Functions)
// Service role key hanya dipakai di server. Jangan pernah diekspor ke browser.

function getConfig() {
  return {
    url: String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, ""),
    anonKey: String(process.env.SUPABASE_ANON_KEY || "").trim(),
    serviceKey: String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
  };
}

function isConfigured() {
  const config = getConfig();
  return Boolean(config.url && config.anonKey && config.serviceKey);
}

function serviceHeaders(config, extra) {
  return Object.assign({
    apikey: config.serviceKey,
    Authorization: `Bearer ${config.serviceKey}`,
    "Content-Type": "application/json"
  }, extra || {});
}

// Verifikasi access token pengguna lewat Supabase Auth (auth.getUser).
async function getUser(accessToken) {
  const config = getConfig();
  if (!config.url || !config.anonKey || !accessToken) return null;

  const response = await fetch(`${config.url}/auth/v1/user`, {
    method: "GET",
    headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` }
  });
  if (!response.ok) return null;

  const user = await response.json().catch(() => null);
  return user && typeof user.id === "string" && user.id ? user : null;
}

// Kode Lynk.id sama untuk semua pembeli, jadi tidak boleh dikunci ke satu akun.
// Kunci uniknya pasangan (code_hash, user_id): satu akun mencatat satu kode sekali saja.
async function findRedemption(codeHash, userId) {
  const config = getConfig();
  const url = `${config.url}/rest/v1/redemptions?code_hash=eq.${encodeURIComponent(codeHash)}&user_id=eq.${encodeURIComponent(userId)}&select=*`;
  const response = await fetch(url, { method: "GET", headers: serviceHeaders(config) });
  if (!response.ok) {
    const error = new Error("Gagal membaca data redemption.");
    error.status = 500;
    throw error;
  }
  const rows = await response.json().catch(() => []);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function insertRedemption(row) {
  const config = getConfig();
  const response = await fetch(`${config.url}/rest/v1/redemptions`, {
    method: "POST",
    headers: serviceHeaders(config, { Prefer: "return=representation" }),
    body: JSON.stringify(row)
  });
  if (response.status === 409) {
    const error = new Error("Kode sudah tercatat.");
    error.status = 409;
    throw error;
  }
  if (!response.ok) {
    const error = new Error("Gagal menyimpan redemption.");
    error.status = 500;
    throw error;
  }
  const rows = await response.json().catch(() => []);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function getSubscription(userId) {
  const config = getConfig();
  const url = `${config.url}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=*`;
  const response = await fetch(url, { method: "GET", headers: serviceHeaders(config) });
  if (!response.ok) {
    const error = new Error("Gagal membaca data langganan.");
    error.status = 500;
    throw error;
  }
  const rows = await response.json().catch(() => []);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function upsertSubscription(row) {
  const config = getConfig();
  const response = await fetch(`${config.url}/rest/v1/subscriptions?on_conflict=user_id`, {
    method: "POST",
    headers: serviceHeaders(config, { Prefer: "resolution=merge-duplicates,return=representation" }),
    body: JSON.stringify(row)
  });
  if (!response.ok) {
    const error = new Error("Gagal menyimpan data langganan.");
    error.status = 500;
    throw error;
  }
  const rows = await response.json().catch(() => []);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

module.exports = { getConfig, isConfigured, getUser, findRedemption, insertRedemption, getSubscription, upsertSubscription };
