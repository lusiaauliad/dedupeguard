// POST /api/admin-login  { "username": "...", "password": "..." }  ->  { token, expiresAt }
// Default account: see api/_lib/auth.js. Override with ADMIN_USERNAME / ADMIN_PASSWORD in Vercel.

const { getSecret, checkCredentials, createToken, readJsonBody, sendJson } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Metode tidak diizinkan." });
  }

  const body = readJsonBody(req);
  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!username || !password || !checkCredentials(username, password)) {
    // Small delay slows down password guessing
    await new Promise(resolve => setTimeout(resolve, 700));
    return sendJson(res, 401, { error: "Username atau password salah." });
  }

  const { token, exp } = createToken(getSecret());
  return sendJson(res, 200, { token, expiresAt: new Date(exp).toISOString() });
};
