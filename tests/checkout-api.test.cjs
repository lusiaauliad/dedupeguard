// Tes api/checkout.js dan api/payment-status.js (mock fetch, tanpa jaringan).
// Jalankan: node --test tests/checkout-api.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

const root = path.join(__dirname, "..");
const checkout = require(path.join(root, "api/checkout.js"));
const status = require(path.join(root, "api/payment-status.js"));
const { calculateOrder } = require(path.join(root, "plans.js"));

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

const buyer = {
  name: "Lusia Aulia",
  email: "lusia@example.com",
  phone: "081234567890",
  company: "DedupeGuard",
  city: "Bandung"
};

function withFetchMock(responder, fn) {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    return responder(String(url), options);
  };
  return Promise.resolve()
    .then(() => fn(calls))
    .finally(() => { global.fetch = originalFetch; });
}

function withEnv(vars, fn) {
  const saved = {};
  for (const key of Object.keys(vars)) {
    saved[key] = process.env[key];
    if (vars[key] === undefined) delete process.env[key];
    else process.env[key] = vars[key];
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(vars)) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    });
}

function sumopodOk(payload) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });
}

test("harga dihitung di server, amount dari browser diabaikan", async () => {
  await withEnv({ SUMOPOD_API_KEY: "test-key", SUMOPOD_BASE_URL: undefined, SUMOPOD_MODE: undefined }, () =>
    withFetchMock(() => sumopodOk({
      payment_id: "pay_123",
      payment_link_url: "https://pay.sumopod.test/abc123",
      status: "pending"
    }), async (calls) => {
      const res = mockRes();
      await checkout({
        method: "POST",
        headers: { host: "dedupeguard.vercel.app", "x-forwarded-proto": "https" },
        body: {
          plan: "pro",
          billing: "monthly",
          promoCode: "HEMAT20",
          amount: 1000,
          buyer
        }
      }, res);

      assert.equal(res.statusCode, 200);
      const body = res.json();
      const expected = calculateOrder("pro", "monthly", "HEMAT20");

      assert.equal(body.ok, true);
      assert.equal(body.amount, expected.total);
      assert.equal(body.amount, 43512);
      assert.equal(body.subtotal, 49000);
      assert.equal(body.discount, 9800);
      assert.equal(body.tax, 4312);
      assert.equal(body.paymentLinkUrl, "https://pay.sumopod.test/abc123");
      assert.equal(body.paymentId, "pay_123");

      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, "https://api-pay-sandbox.sumopod.com/api/v1/payments");
      assert.equal(calls[0].options.method, "POST");
      assert.equal(calls[0].options.headers["X-Api-Key"], "test-key");

      const sent = JSON.parse(calls[0].options.body);
      assert.equal(sent.amount, 43512);
      assert.equal(sent.currency, "IDR");
      assert.equal(sent.payment_method_type_code, "QRIS");
      assert.equal(sent.order_id, body.orderId);
      assert.equal(
        sent.success_return_url,
        "https://dedupeguard.vercel.app/payment-success.html?order_id=" + encodeURIComponent(body.orderId)
      );
      assert.equal(sent.cancel_return_url, "https://dedupeguard.vercel.app/checkout.html");
    }));
});

test("paket Tim tahunan pakai harga server dan base URL dari env", async () => {
  await withEnv({
    SUMOPOD_API_KEY: "kunci-lain",
    SUMOPOD_BASE_URL: "https://api-pay-sandbox.sumopod.com/api/v1/",
    SUMOPOD_MODE: "sandbox"
  }, () =>
    withFetchMock(() => sumopodOk({
      payment_id: "pay_team",
      payment_link_url: "https://pay.sumopod.test/team"
    }), async (calls) => {
      const res = mockRes();
      await checkout({
        method: "POST",
        headers: { host: "dedupeguard.vercel.app" },
        body: { plan: "team", billing: "yearly", amount: 5, buyer }
      }, res);

      assert.equal(res.statusCode, 200);
      const expected = calculateOrder("team", "yearly", "");
      assert.equal(res.json().amount, expected.total);
      assert.equal(calls[0].url, "https://api-pay-sandbox.sumopod.com/api/v1/payments");
      assert.equal(JSON.parse(calls[0].options.body).amount, expected.total);
    }));
});

test("503 dan pesan mode demo kalau SUMOPOD_API_KEY kosong", async () => {
  await withEnv({ SUMOPOD_API_KEY: undefined }, () =>
    withFetchMock(() => { throw new Error("fetch tidak boleh dipanggil"); }, async (calls) => {
      const res = mockRes();
      await checkout({
        method: "POST",
        headers: { host: "dedupeguard.vercel.app" },
        body: { plan: "pro", billing: "monthly", buyer }
      }, res);

      assert.equal(res.statusCode, 503);
      const body = res.json();
      assert.equal(body.ok, false);
      assert.match(body.message, /mode demo/i);
      assert.equal(calls.length, 0);
    }));
});

test("paket atau siklus tagihan tidak valid ditolak 400", async () => {
  await withEnv({ SUMOPOD_API_KEY: "test-key" }, () =>
    withFetchMock(() => { throw new Error("fetch tidak boleh dipanggil"); }, async (calls) => {
      for (const body of [
        { plan: "free", billing: "monthly", buyer },
        { plan: "enterprise", billing: "monthly", buyer },
        { plan: "pro", billing: "weekly", buyer },
        { plan: "pro", billing: "monthly", buyer: {} }
      ]) {
        const res = mockRes();
        await checkout({ method: "POST", headers: { host: "dedupeguard.vercel.app" }, body }, res);
        assert.equal(res.statusCode, 400, JSON.stringify(body));
        assert.equal(res.json().ok, false);
      }
      assert.equal(calls.length, 0);
    }));
});

test("checkout hanya menerima POST (GET memberi status konfigurasi)", async () => {
  const getRes = mockRes();
  await checkout({ method: "GET" }, getRes);
  assert.equal(getRes.statusCode, 200);
  assert.equal(typeof getRes.json().configured, "boolean");

  const putRes = mockRes();
  await checkout({ method: "PUT" }, putRes);
  assert.equal(putRes.statusCode, 405);
});

test("payment-status meneruskan status paid dari Sumopod", async () => {
  await withEnv({ SUMOPOD_API_KEY: "test-key", SUMOPOD_BASE_URL: undefined, SUMOPOD_MODE: "sandbox" }, () =>
    withFetchMock(() => sumopodOk({
      data: { order_id: "DG-123", status: "paid", paid_at: "2026-01-02T03:04:05.000Z", amount: 54450 }
    }), async (calls) => {
      const res = mockRes();
      await status({ method: "GET", query: { order_id: "DG-123" } }, res);

      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.ok, true);
      assert.equal(body.paid, true);
      assert.equal(body.status, "paid");
      assert.equal(body.verified, true);
      assert.equal(body.paidAt, "2026-01-02T03:04:05.000Z");
      assert.equal(body.mode, "sandbox");
      assert.ok(calls[0].url.endsWith("/payments?order_id=DG-123"));
      assert.equal(calls[0].options.headers["X-Api-Key"], "test-key");
    }));
});

test("payment-status: pending berarti belum paid, order_id wajib", async () => {
  await withEnv({ SUMOPOD_API_KEY: "test-key" }, () =>
    withFetchMock(() => sumopodOk({ data: [{ order_id: "DG-999", status: "pending", amount: 54450 }] }), async () => {
      const res = mockRes();
      await status({ method: "GET", query: { order_id: "DG-999" } }, res);
      assert.equal(res.statusCode, 200);
      assert.equal(res.json().paid, false);
      assert.equal(res.json().status, "pending");
    }));

  const missing = mockRes();
  await status({ method: "GET", query: {} }, missing);
  assert.equal(missing.statusCode, 400);

  const wrongMethod = mockRes();
  await status({ method: "POST" }, wrongMethod);
  assert.equal(wrongMethod.statusCode, 405);
});

test("payment-status pakai endpoint publik Sumopod kalau ada payment_id", async () => {
  await withEnv({ SUMOPOD_API_KEY: "test-key", SUMOPOD_BASE_URL: undefined }, () =>
    withFetchMock(() => sumopodOk({ status: "paid", order_id: "DG-555", amount: 43512 }), async (calls) => {
      const res = mockRes();
      await status({ method: "GET", query: { order_id: "DG-555", payment_id: "uuid-555" } }, res);

      assert.equal(res.statusCode, 200);
      const body = res.json();
      assert.equal(body.paid, true);
      assert.equal(body.status, "paid");
      assert.equal(body.verified, true);
      assert.equal(body.amount, 43512);
      assert.equal(calls[0].url, "https://api-pay-sandbox.sumopod.com/api/v1/public/payments/uuid-555/status");
    }));
});

test("payment-status 503 kalau API key belum ada", async () => {
  await withEnv({ SUMOPOD_API_KEY: undefined }, () =>
    withFetchMock(() => { throw new Error("fetch tidak boleh dipanggil"); }, async () => {
      const res = mockRes();
      await status({ method: "GET", query: { order_id: "DG-123" } }, res);
      assert.equal(res.statusCode, 503);
      assert.equal(res.json().paid, false);
    }));
});
