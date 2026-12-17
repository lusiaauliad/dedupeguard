// Tes perhitungan harga, promo, dan kategori file (harga final tanpa pajak).
// Jalankan: node --test tests/plans.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

// plans.js memakai localStorage di browser; sediakan pengganti sederhana untuk Node.
global.localStorage = {
  data: {},
  getItem(key) { return this.data[key] ?? null; },
  setItem(key, value) { this.data[key] = String(value); },
  removeItem(key) { delete this.data[key]; }
};

const { PLANS, calculateOrder, formatRupiah, fileCategory, getLynkUrl } = require(path.join(__dirname, "..", "plans.js"));

test("harga Pro bulanan adalah harga final tanpa pajak", () => {
  const order = calculateOrder("pro", "monthly", "");
  assert.equal(order.subtotal, 49000);
  assert.equal(order.total, 49000);
  assert.equal(order.tax, undefined);
});

test("tahunan lebih murah 20% dibanding 12 bulan", () => {
  const order = calculateOrder("pro", "yearly", "");
  assert.equal(order.subtotal, 470000);
  assert.equal(order.yearlySaving, 49000 * 12 - 470000);
  assert.equal(order.total, 470000);
});

test("kode promo persen dan nominal", () => {
  assert.equal(calculateOrder("pro", "yearly", "HEMAT20").total, 376000);
  assert.equal(calculateOrder("pro", "monthly", "dedupe10").discount, 4900);
  assert.equal(calculateOrder("pro", "monthly", "WELCOME25K").discount, 25000);
});

test("kode promo tidak valid diabaikan", () => {
  const order = calculateOrder("team", "monthly", "PALSU");
  assert.equal(order.promo, null);
  assert.equal(order.discount, 0);
});

test("potongan nominal tidak melebihi subtotal", () => {
  const order = calculateOrder("free", "monthly", "WELCOME25K");
  assert.ok(order.total >= 0);
});

test("format Rupiah", () => {
  assert.equal(formatRupiah(1430000), "Rp1.430.000");
});

test("batas file dan fitur paket Gratis", () => {
  assert.equal(PLANS.free.fileLimit, 10);
  assert.equal(PLANS.free.historyLimit, 1);
  assert.equal(PLANS.free.duplicatePreviewLimit, 3);
  assert.equal(PLANS.pro.fileLimit, Infinity);
  assert.equal(PLANS.pro.historyLimit, Infinity);
  assert.equal(PLANS.pro.duplicatePreviewLimit, Infinity);
  assert.equal(PLANS.team.duplicatePreviewLimit, Infinity);
});

test("link Lynk.id hanya Pro bulanan yang tersedia", () => {
  assert.equal(getLynkUrl("pro", "monthly"), "https://lynk.id/lusiaaulia/qqxr00934ql7");
  assert.equal(getLynkUrl("pro", "yearly"), "");
  assert.equal(getLynkUrl("team", "monthly"), "");
  assert.equal(getLynkUrl("team", "yearly"), "");
});

test("kategori file dari ekstensi", () => {
  assert.equal(fileCategory({ name: "Foto/IMG_001.JPG" }), "Images");
  assert.equal(fileCategory({ name: "laporan.pdf" }), "Documents");
  assert.equal(fileCategory({ name: "tanpa-ekstensi" }), "Other");
});
