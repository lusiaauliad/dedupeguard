// Tes login admin di sisi server (api/admin-login.js dan api/admin-verify.js).
// Jalankan: node --test tests/admin-auth.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

const root = path.join(__dirname, "..");
const { createToken, verifyToken } = require(path.join(root, "api/_lib/auth.js"));
const login = require(path.join(root, "api/admin-login.js"));
const verify = require(path.join(root, "api/admin-verify.js"));

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: "",
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    end(body) { this.body = body; },
    json() { return JSON.parse(this.body); }
  };
}

test("token valid bisa diverifikasi, token palsu ditolak", () => {
  const { token } = createToken("rahasia");
  assert.ok(verifyToken(token, "rahasia"));
  assert.equal(verifyToken(token, "kunci-lain"), null);
  assert.equal(verifyToken(token + "x", "rahasia"), null);
  assert.equal(verifyToken("asal", "rahasia"), null);
});

test("token kedaluwarsa ditolak", () => {
  const { token } = createToken("rahasia", Date.now() - 9 * 60 * 60 * 1000);
  assert.equal(verifyToken(token, "rahasia"), null);
});

test("akun bawaan dedupeadmin / dedupeadmin bisa login", async () => {
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;

  const right = mockRes();
  await login({ method: "POST", body: { username: "dedupeadmin", password: "dedupeadmin" } }, right);
  assert.equal(right.statusCode, 200);
  const { token } = right.json();

  const ok = mockRes();
  verify({ headers: { authorization: `Bearer ${token}` } }, ok);
  assert.equal(ok.statusCode, 200);

  const noToken = mockRes();
  verify({ headers: {} }, noToken);
  assert.equal(noToken.statusCode, 401);
});

test("username atau password salah ditolak", async () => {
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;

  for (const body of [
    { username: "dedupeadmin", password: "salah" },
    { username: "admin", password: "dedupeadmin" },
    { username: "", password: "" },
    {}
  ]) {
    const res = mockRes();
    await login({ method: "POST", body }, res);
    assert.equal(res.statusCode, 401, JSON.stringify(body));
  }
});

test("akun bisa diganti lewat Environment Variables Vercel", async () => {
  process.env.ADMIN_USERNAME = "bos";
  process.env.ADMIN_PASSWORD = "Rahasia-Kelompok5";

  const oldDefault = mockRes();
  await login({ method: "POST", body: { username: "dedupeadmin", password: "dedupeadmin" } }, oldDefault);
  assert.equal(oldDefault.statusCode, 401);

  const custom = mockRes();
  await login({ method: "POST", body: JSON.stringify({ username: "bos", password: "Rahasia-Kelompok5" }) }, custom);
  assert.equal(custom.statusCode, 200);

  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;
});

test("hanya menerima POST", async () => {
  const res = mockRes();
  await login({ method: "GET" }, res);
  assert.equal(res.statusCode, 405);
});
