// Tes /api/activate: wajib login, kode benar/salah/kosong, kode sama untuk banyak akun,
// akun sama idempoten, dan env kosong. Supabase di-mock lewat global.fetch.
// Jalankan: node --test tests/activate.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const path = require("path");

const handler = require(path.join(__dirname, "..", "api", "activate.js"));

const ENV_KEYS = [
  "CODE_PRO_MONTHLY", "CODE_PRO_YEARLY", "CODE_TEAM_MONTHLY", "CODE_TEAM_YEARLY",
  "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"
];

const SUPABASE_URL = "https://contoh.supabase.co";
const USER_A = { id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", email: "a@contoh.com" };
const USER_B = { id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", email: "b@contoh.com" };

let state;
const originalFetch = global.fetch;

function jsonResponse(status, data) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data
  };
}

global.fetch = async (url, options = {}) => {
  const parsed = new URL(url);
  const method = options.method || "GET";
  const headers = options.headers || {};

  if (parsed.pathname === "/auth/v1/user") {
    const token = String(headers.Authorization || "").replace(/^Bearer\s+/i, "");
    const user = state.users[token];
    return user ? jsonResponse(200, user) : jsonResponse(401, { msg: "invalid token" });
  }

  if (parsed.pathname === "/rest/v1/redemptions") {
    if (method === "GET") {
      const hash = (parsed.searchParams.get("code_hash") || "").replace(/^eq\./, "");
      const userId = (parsed.searchParams.get("user_id") || "").replace(/^eq\./, "");
      return jsonResponse(200, state.redemptions.filter(row =>
        row.code_hash === hash && (!userId || row.user_id === userId)));
    }
    if (method === "POST") {
      const row = JSON.parse(options.body);
      if (state.redemptions.some(item => item.code_hash === row.code_hash && item.user_id === row.user_id)) {
        return jsonResponse(409, { code: "23505" });
      }
      state.redemptions.push(row);
      return jsonResponse(201, [row]);
    }
  }

  if (parsed.pathname === "/rest/v1/subscriptions") {
    if (method === "GET") {
      const userId = (parsed.searchParams.get("user_id") || "").replace(/^eq\./, "");
      return jsonResponse(200, state.subscriptions.filter(row => row.user_id === userId));
    }
    if (method === "POST") {
      const row = JSON.parse(options.body);
      const index = state.subscriptions.findIndex(item => item.user_id === row.user_id);
      if (index >= 0) state.subscriptions[index] = row;
      else state.subscriptions.push(row);
      return jsonResponse(200, [row]);
    }
  }

  return jsonResponse(404, { message: "not found" });
};

function setEnv(values) {
  ENV_KEYS.forEach(key => { delete process.env[key]; });
  process.env.SUPABASE_URL = SUPABASE_URL;
  process.env.SUPABASE_ANON_KEY = "anon-publik";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-rahasia";
  Object.assign(process.env, values || {});
}

async function call(body, { method = "POST", token = "" } = {}) {
  const req = { method, body, headers: token ? { authorization: `Bearer ${token}` } : {} };
  let payload = "";
  const res = {
    setHeader() {},
    end(text) { payload = text; }
  };
  await handler(req, res);
  return { status: res.statusCode || 0, body: payload ? JSON.parse(payload) : null };
}

test.beforeEach(() => {
  state = {
    users: { "token-a": USER_A, "token-b": USER_B },
    redemptions: [],
    subscriptions: []
  };
  setEnv({ CODE_PRO_MONTHLY: "DG-PRO-SATU", CODE_PRO_YEARLY: "DG-PRO-TAHUN" });
});

test.after(() => { global.fetch = originalFetch; });

test("tanpa token ditolak 401", async () => {
  const res = await call({ code: "DG-PRO-SATU" });
  assert.equal(res.status, 401);
  assert.equal(res.body.ok, false);
});

test("token tidak valid ditolak 401", async () => {
  const res = await call({ code: "DG-PRO-SATU" }, { token: "token-palsu" });
  assert.equal(res.status, 401);
});

test("kode benar mengembalikan plan, billing, dan masa aktif", async () => {
  const res = await call({ code: "DG-PRO-SATU" }, { token: "token-a" });
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.plan, "pro");
  assert.equal(res.body.billing, "monthly");

  const days = (new Date(res.body.expiresAt) - new Date(res.body.activatedAt)) / (24 * 60 * 60 * 1000);
  assert.ok(Math.abs(days - 30) < 0.01, `masa aktif bulanan harus 30 hari, dapat ${days}`);

  assert.equal(state.subscriptions.length, 1);
  assert.equal(state.subscriptions[0].user_id, USER_A.id);

  // Redemption menyimpan hash SHA-256, bukan kode asli
  const expectedHash = crypto.createHash("sha256").update("dg-pro-satu").digest("hex");
  assert.equal(state.redemptions.length, 1);
  assert.equal(state.redemptions[0].code_hash, expectedHash);
  assert.ok(!JSON.stringify(state.redemptions).includes("DG-PRO-SATU"));
});

test("tidak case-sensitive dan spasi di awal/akhir diabaikan", async () => {
  setEnv({ CODE_TEAM_YEARLY: "Tim-Satu-Tahun" });
  const res = await call({ code: "  tim-satu-tahun  " }, { token: "token-a" });
  assert.equal(res.status, 200);
  assert.equal(res.body.plan, "team");
  assert.equal(res.body.billing, "yearly");
});

test("kode salah ditolak 401 setelah jeda 700 ms", async () => {
  const started = Date.now();
  const res = await call({ code: "DG-SALAH" }, { token: "token-a" });
  const elapsed = Date.now() - started;
  assert.equal(res.status, 401);
  assert.equal(res.body.ok, false);
  assert.ok(elapsed >= 650, `jeda terlalu cepat: ${elapsed} ms`);
});

test("kode kosong ditolak 400", async () => {
  assert.equal((await call({ code: "   " }, { token: "token-a" })).status, 400);
  assert.equal((await call({}, { token: "token-a" })).status, 400);
});

test("env kode kosong menjawab 503", async () => {
  setEnv({ CODE_PRO_MONTHLY: "", CODE_PRO_YEARLY: "" });
  const res = await call({ code: "DG-APA-SAJA" }, { token: "token-a" });
  assert.equal(res.status, 503);
  assert.equal(res.body.ok, false);
});

test("metode selain POST ditolak 405", async () => {
  const res = await call(null, { method: "GET" });
  assert.equal(res.status, 405);
});

test("dua akun berbeda dengan kode yang sama sama-sama berhasil", async () => {
  const first = await call({ code: "DG-PRO-SATU" }, { token: "token-a" });
  assert.equal(first.status, 200);
  assert.equal(first.body.plan, "pro");

  const second = await call({ code: "DG-PRO-SATU" }, { token: "token-b" });
  assert.equal(second.status, 200);
  assert.equal(second.body.ok, true);
  assert.equal(second.body.plan, "pro");

  assert.equal(state.redemptions.length, 2);
  assert.deepEqual(
    state.redemptions.map(row => row.user_id).sort(),
    [USER_A.id, USER_B.id].sort()
  );
  assert.equal(state.subscriptions.length, 2);
  assert.equal(state.subscriptions.filter(row => row.user_id === USER_B.id).length, 1);
});

test("akun yang sama boleh mengulang kode dan idempoten", async () => {
  const first = await call({ code: "DG-PRO-SATU" }, { token: "token-a" });
  assert.equal(first.status, 200);

  const repeat = await call({ code: "DG-PRO-SATU" }, { token: "token-a" });
  assert.equal(repeat.status, 200);
  assert.equal(repeat.body.expiresAt, first.body.expiresAt);
  assert.equal(state.redemptions.length, 1);
  assert.equal(state.subscriptions.length, 1);
});
