// Memastikan setiap ID yang dipanggil di JavaScript benar-benar ada di HTML.
// Jalankan: node tests/validate-dom.cjs
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const pairs = [
  ["index.html", ["script.js"]],
  ["checkout.html", ["checkout.js"]],
  ["activation.html", ["activation.js"]],
  ["payment-success.html", ["payment-success.js"]],
  ["analytics.html", ["analytics.js"]],
  ["admin.html", ["admin.js"]],
  ["login.html", ["login.js"]]
];

const required = ["index.html", "checkout.html", "activation.html", "payment-success.html", "legal.html", "analytics.html", "admin.html", "login.html", "plans.js", "admin-auth.js", "auth.js", "login.js", "api/admin-login.js", "api/admin-verify.js", "api/activate.js", "api/config.js", "api/_lib/supabase.js", "supabase/schema.sql", ".env.example", "vercel.json"];
let failed = false;

for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) {
    console.error(`✗ File wajib tidak ada: ${file}`);
    failed = true;
  }
}

for (const [htmlFile, scripts] of pairs) {
  const html = fs.readFileSync(path.join(root, htmlFile), "utf8");
  const ids = new Set();

  for (const script of scripts) {
    const js = fs.readFileSync(path.join(root, script), "utf8");
    for (const match of js.matchAll(/getElementById\("([\w-]+)"\)/g)) ids.add(match[1]);
    for (const match of js.matchAll(/\$\("#([\w-]+)"\)/g)) ids.add(match[1]);
  }

  const missing = [...ids].filter(id => !html.includes(`id="${id}"`));
  if (missing.length) {
    console.error(`✗ ${htmlFile}: ID tidak ditemukan -> ${missing.join(", ")}`);
    failed = true;
  } else {
    console.log(`✓ ${htmlFile}: ${ids.size} ID cocok`);
  }
}

// Semua link lokal antar halaman harus mengarah ke file yang ada
for (const htmlFile of required.filter(f => f.endsWith(".html"))) {
  const html = fs.readFileSync(path.join(root, htmlFile), "utf8");
  for (const match of html.matchAll(/(?:href|src)="([^"#?:]+)(?:[?#][^"]*)?"/g)) {
    const target = match[1];
    if (!target || target.startsWith("//") || target.startsWith("/_vercel/")) continue;
    if (!fs.existsSync(path.join(root, target))) {
      console.error(`✗ ${htmlFile}: link rusak -> ${target}`);
      failed = true;
    }
  }
}

if (failed) process.exit(1);
console.log("✓ Semua halaman dan link lokal valid.");
