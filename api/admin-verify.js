// GET /api/admin-verify  (header: Authorization: Bearer <token>)  ->  { ok, expiresAt }

const { getSecret, verifyToken, sendJson } = require("./_lib/auth");

module.exports = (req, res) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const data = verifyToken(token, getSecret());

  if (!data) return sendJson(res, 401, { ok: false, error: "Sesi tidak valid atau sudah berakhir." });
  return sendJson(res, 200, { ok: true, expiresAt: new Date(data.exp).toISOString() });
};
