// Tes /api/config: hanya URL + anon key, service role tidak pernah bocor.
// Jalankan: node --test tests/config.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

const handler = require(path.join(__dirname, "..", "api", "config.js"));

async function call(method = "GET") {
  const req = { method };
  let payload = "";
  const res = { setHeader() {}, end(text) { payload = text; } };
  await handler(req, res);
  return { status: res.statusCode || 0, body: payload ? JSON.parse(payload) : null };
}

test("mengembalikan supabaseUrl dan supabaseAnonKey saja", async () => {
  process.env.SUPABASE_URL = "https://contoh.supabase.co/";
  process.env.SUPABASE_ANON_KEY = "anon-publik";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-rahasia-jangan-bocor";

  const res = await call();
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { supabaseUrl: "https://contoh.supabase.co", supabaseAnonKey: "anon-publik" });
  assert.ok(!JSON.stringify(res.body).includes("service-rahasia"));
  assert.equal(res.body.supabaseServiceRoleKey, undefined);
});

test("env kosong menjawab 503", async () => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
  const res = await call();
  assert.equal(res.status, 503);
  assert.equal(res.body.ok, false);
});

test("metode selain GET ditolak 405", async () => {
  process.env.SUPABASE_URL = "https://contoh.supabase.co";
  process.env.SUPABASE_ANON_KEY = "anon-publik";
  const res = await call("POST");
  assert.equal(res.status, 405);
});
