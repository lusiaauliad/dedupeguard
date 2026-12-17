// GET /api/config  ->  { supabaseUrl, supabaseAnonKey }
// Hanya URL dan anon key publik. Service role key TIDAK pernah dikirim ke browser.

const { sendJson } = require("./_lib/auth");

module.exports = (req, res) => {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { ok: false, error: "Metode tidak diizinkan." });
  }

  const supabaseUrl = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const supabaseAnonKey = String(process.env.SUPABASE_ANON_KEY || "").trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return sendJson(res, 503, { ok: false, error: "Login belum dikonfigurasi di server." });
  }

  return sendJson(res, 200, { supabaseUrl, supabaseAnonKey });
};
