// Tes /api/activate: kode benar, salah, kosong, dan env kosong.
// Jalankan: node --test tests/activate.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

const handler = require(path.join(__dirname, "..", "api", "activate.js"));

const ENV_KEYS = ["CODE_PRO_MONTHLY", "CODE_PRO_YEARLY", "CODE_TEAM_MONTHLY", "CODE_TEAM_YEARLY"];

function setEnv(values) {
  ENV_KEYS.forEach(key => { delete process.env[key]; });
  Object.assign(process.env, values || {});
}

async function call(body, method = "POST") {
  const req = { method, body };
  const headers = {};
  let status = 0;
  let payload = "";
  const res = {
    setHeader(name, value) { headers[name] = value; },
    end(text) { payload = text; }
  };
  await handler(req, res);
  return { status: res.statusCode || 0, headers, body: payload ? JSON.parse(payload) : null, rawStatus: status };
}

test("kode benar mengembalikan plan dan billing", async () => {
  setEnv({ CODE_PRO_MONTHLY: "DG-PRO-SATU", CODE_PRO_YEARLY: "DG-PRO-TAHUN" });
  const res = await call({ code: "DG-PRO-SATU" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true, plan: "pro", billing: "monthly" });

  const yearly = await call({ code: "DG-PRO-TAHUN" });
  assert.equal(yearly.status, 200);
  assert.equal(yearly.body.plan, "pro");
  assert.equal(yearly.body.billing, "yearly");
});

test("tidak case-sensitive dan spasi di awal/akhir diabaikan", async () => {
  setEnv({ CODE_TEAM_YEARLY: "Tim-Satu-Tahun" });
  const res = await call({ code: "  tim-satu-tahun  " });
  assert.equal(res.status, 200);
  assert.equal(res.body.plan, "team");
  assert.equal(res.body.billing, "yearly");
});

test("kode salah ditolak setelah jeda 700 ms", async () => {
  setEnv({ CODE_PRO_MONTHLY: "DG-BENAR" });
  const started = Date.now();
  const res = await call({ code: "DG-SALAH" });
  const elapsed = Date.now() - started;
  assert.equal(res.status, 401);
  assert.equal(res.body.ok, false);
  assert.ok(elapsed >= 650, `jeda terlalu cepat: ${elapsed} ms`);
});

test("kode kosong ditolak 400", async () => {
  setEnv({ CODE_PRO_MONTHLY: "DG-BENAR" });
  assert.equal((await call({ code: "   " })).status, 400);
  assert.equal((await call({})).status, 400);
});

test("env kosong menjawab 503 dan kode apa pun ditolak", async () => {
  setEnv({ CODE_PRO_MONTHLY: "", CODE_PRO_YEARLY: "" });
  const res = await call({ code: "DG-APA-SAJA" });
  assert.equal(res.status, 503);
  assert.equal(res.body.ok, false);
});

test("metode selain POST ditolak 405", async () => {
  setEnv({ CODE_PRO_MONTHLY: "DG-BENAR" });
  const res = await call(null, "GET");
  assert.equal(res.status, 405);
});
