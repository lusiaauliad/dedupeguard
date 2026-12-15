// DEDUPEGUARD - ADMIN AUTH (browser side)
// Used by admin.html (login) and analytics.html (protected dashboard).
//
// On Vercel the username and password are checked by /api/admin-login.
// On localhost (Live Server / python http.server) there are no API functions,
// so the default account is checked here instead, by SHA-256 hash (localhost only).

const ADMIN_TOKEN_KEY = "dedupeguard_admin_token";
const LOCAL_DEV_TOKEN = "local-dev";
const LOCAL_DEV_USERNAME = "dedupeadmin";
const LOCAL_DEV_PASSWORD_SHA256 = "b10ddbf407725c82d8ca6511540017084b9de37471e55cd1393287e52f62f466";
const IS_LOCALHOST = ["localhost", "127.0.0.1", "[::1]", ""].includes(location.hostname);

function getAdminToken() {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) || localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch (error) {
    return null;
  }
}

function saveAdminToken(token, remember) {
  try {
    clearAdminToken();
    (remember ? localStorage : sessionStorage).setItem(ADMIN_TOKEN_KEY, token);
  } catch (error) {
    /* storage unavailable: session lasts until the page closes */
  }
}

function clearAdminToken() {
  try {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch (error) {
    /* ignore */
  }
}

// Returns parsed JSON, or null when the API is not available (e.g. static local server)
async function callAdminApi(path, options = {}) {
  try {
    const response = await fetch(path, { cache: "no-store", ...options });
    const type = response.headers.get("content-type") || "";
    if (!type.includes("application/json")) return null;
    return { status: response.status, data: await response.json() };
  } catch (error) {
    return null;
  }
}

async function sha256Hex(text) {
  const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function adminLogin(username, password, remember) {
  const result = await callAdminApi("/api/admin-login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });

  if (!result) {
    if (IS_LOCALHOST) {
      if (username.trim() === LOCAL_DEV_USERNAME && (await sha256Hex(password)) === LOCAL_DEV_PASSWORD_SHA256) {
        saveAdminToken(LOCAL_DEV_TOKEN, remember);
        return { ok: true, local: true };
      }
      return { ok: false, error: "Username atau password salah." };
    }
    return { ok: false, error: "Server login tidak bisa dihubungi. Coba lagi beberapa saat." };
  }

  if (result.status === 200 && result.data.token) {
    saveAdminToken(result.data.token, remember);
    return { ok: true };
  }
  return { ok: false, error: result.data.error || "Login gagal." };
}

async function isAdminLoggedIn() {
  const token = getAdminToken();
  if (!token) return false;
  if (token === LOCAL_DEV_TOKEN) return IS_LOCALHOST;

  const result = await callAdminApi("/api/admin-verify", {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (result && result.status === 200 && result.data.ok) return true;

  clearAdminToken();
  return false;
}

function adminLogout() {
  clearAdminToken();
  location.replace("admin.html");
}
