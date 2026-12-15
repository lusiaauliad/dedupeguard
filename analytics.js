// DEDUPEGUARD - ANALYTICS CONSOLE
// Reads scan history from IndexedDB and checkout orders from localStorage.

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

const DB_NAME = "DedupeGuardDB";
const STORE_NAME = "scanHistory";

const state = {
  view: "overview",
  period: "daily",
  scans: [],
  orders: []
};

const VIEW_TITLES = {
  overview: ["Overview", "Semua data dibaca dari browser ini (IndexedDB & localStorage)."],
  scans: ["Analitik Pemindaian", "Seberapa banyak data duplikat yang ditemukan."],
  sales: ["Penjualan", "Pendapatan paket dari checkout."],
  orders: ["Pesanan", "Semua transaksi checkout."]
};

const CATEGORY_LABELS = {
  Images: "Gambar",
  Videos: "Video",
  Documents: "Dokumen",
  Audio: "Audio",
  Archives: "Arsip",
  Code: "Kode",
  Other: "Lainnya"
};

const CATEGORY_COLORS = {
  Images: "#3478d4",
  Videos: "#6b5fe0",
  Documents: "#22a66b",
  Audio: "#e0a23a",
  Archives: "#d34c4c",
  Code: "#1aa3b8",
  Other: "#9aa5b5"
};

// ---------- HELPERS ----------

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

function formatSize(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1024 ** 3) return (bytes / 1024 ** 2).toFixed(1) + " MB";
  return (bytes / 1024 ** 3).toFixed(2) + " GB";
}

function shortRupiah(value) {
  if (value >= 1e6) return (value / 1e6).toFixed(value >= 1e7 ? 0 : 1) + "jt";
  if (value >= 1e3) return Math.round(value / 1e3) + "rb";
  return String(Math.round(value));
}

function formatDate(iso, withTime = false) {
  const options = { day: "numeric", month: "short", year: "numeric" };
  if (withTime) Object.assign(options, { hour: "2-digit", minute: "2-digit" });
  return new Date(iso).toLocaleString("id-ID", options);
}

let toastTimer;
function showToast(message, type = "info") {
  const toast = $("#toast");
  toast.textContent = message;
  toast.className = "toast show " + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = "toast"; }, 3000);
}

function downloadCsv(filename, rows) {
  const cell = value => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = rows.map(row => row.map(cell).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("CSV berhasil diunduh.", "success");
}

// ---------- DATA LOADING ----------

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("IndexedDB not supported"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function loadScans() {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess = () => { db.close(); resolve(request.result); };
      request.onerror = () => { db.close(); reject(request.error); };
    });
  } catch (error) {
    console.warn(error);
    return [];
  }
}

async function loadData() {
  state.scans = (await loadScans()).sort((a, b) => new Date(a.date) - new Date(b.date));
  state.orders = safeStorageGet(ORDERS_KEY, [])
    .filter(order => order && order.date)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  renderAll();
}

// ---------- PERIOD BUCKETS ----------

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek(date) {
  const d = startOfDay(date);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return d;
}

function startOfMonth(date) {
  const d = startOfDay(date);
  d.setDate(1);
  return d;
}

function buildBuckets(period) {
  const now = new Date();
  const buckets = [];

  if (period === "daily") {
    for (let i = 13; i >= 0; i--) {
      const start = startOfDay(now);
      start.setDate(start.getDate() - i);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      buckets.push({ start, end, label: `${start.getDate()}/${start.getMonth() + 1}` });
    }
  } else if (period === "weekly") {
    for (let i = 7; i >= 0; i--) {
      const start = startOfWeek(now);
      start.setDate(start.getDate() - i * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      buckets.push({ start, end, label: `${start.getDate()}/${start.getMonth() + 1}` });
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const start = startOfMonth(now);
      start.setMonth(start.getMonth() - i);
      const end = new Date(start);
      end.setMonth(end.getMonth() + 1);
      buckets.push({ start, end, label: start.toLocaleDateString("id-ID", { month: "short", year: "2-digit" }) });
    }
  }
  return buckets;
}

function periodLabel() {
  return { daily: "14 hari terakhir", weekly: "8 minggu terakhir", monthly: "6 bulan terakhir" }[state.period];
}

function inRange(items, start, end) {
  return items.filter(item => {
    const d = new Date(item.date);
    return d >= start && d < end;
  });
}

function seriesFor(items, valueFn) {
  return buildBuckets(state.period).map(bucket => {
    const inBucket = inRange(items, bucket.start, bucket.end);
    return { label: bucket.label, items: inBucket, value: valueFn(inBucket) };
  });
}

// ---------- CHARTS ----------

function renderBarChart(container, series, { format = v => v, short = v => v, secondary } = {}) {
  const max = Math.max(1, ...series.map(p => p.value), ...(secondary ? series.map(p => p.second) : []));
  const empty = series.every(p => !p.value && !(secondary && p.second));

  container.innerHTML = `
    ${secondary ? `<div class="chart-legend"><span><i class="lg-a"></i>${secondary.a}</span><span><i class="lg-b"></i>${secondary.b}</span></div>` : ""}
    <div class="chart-bars ${empty ? "is-empty" : ""}">
      ${series.map(point => {
        const pct = Math.round((point.value / max) * 100);
        const pct2 = secondary ? Math.round((point.second / max) * 100) : 0;
        const title = secondary
          ? `${point.label} · ${secondary.a}: ${format(point.value)} · ${secondary.b}: ${format(point.second)}`
          : `${point.label} · ${format(point.value)}`;
        return `
          <div class="chart-col" title="${escapeHTML(title)}">
            <span class="chart-val">${point.value ? short(point.value) : ""}</span>
            <div class="chart-bar-wrap">
              <div class="chart-bar" style="height:${Math.max(pct, point.value ? 2 : 0)}%"></div>
              ${secondary ? `<div class="chart-bar second" style="height:${Math.max(pct2, point.second ? 2 : 0)}%"></div>` : ""}
            </div>
            <span class="chart-label">${escapeHTML(point.label)}</span>
          </div>`;
      }).join("")}
    </div>
    ${empty ? `<p class="chart-empty">Belum ada data di periode ini.</p>` : ""}
  `;
}

function renderDonut(container, entries, format) {
  const total = entries.reduce((sum, e) => sum + e.value, 0);
  if (!total) {
    container.innerHTML = `<p class="chart-empty static">Belum ada duplikat tercatat.</p>`;
    return;
  }

  let angle = 0;
  const stops = entries.map(entry => {
    const from = angle;
    angle += (entry.value / total) * 360;
    return `${entry.color} ${from}deg ${angle}deg`;
  }).join(", ");

  container.innerHTML = `
    <div class="donut" style="background: conic-gradient(${stops})">
      <div class="donut-hole"><strong>${format(total)}</strong><small>total</small></div>
    </div>
    <ul class="donut-legend">
      ${entries.map(entry => `
        <li>
          <i style="background:${entry.color}"></i>
          <span>${escapeHTML(entry.label)}</span>
          <strong>${format(entry.value)}</strong>
          <small>${Math.round((entry.value / total) * 100)}%</small>
        </li>`).join("")}
    </ul>
  `;
}

function renderBreakdown(container, entries, format, emptyText = "Belum ada data.") {
  const max = Math.max(1, ...entries.map(e => e.value));
  if (!entries.length) {
    container.innerHTML = `<p class="chart-empty static">${emptyText}</p>`;
    return;
  }
  container.innerHTML = entries.map(entry => `
    <div class="bd-row">
      <div class="bd-top">
        <span>${escapeHTML(entry.label)}</span>
        <strong>${format(entry.value)}</strong>
      </div>
      <div class="bd-bar"><div style="width:${Math.round((entry.value / max) * 100)}%"></div></div>
      ${entry.sub ? `<small>${escapeHTML(entry.sub)}</small>` : ""}
    </div>
  `).join("");
}

function groupSum(items, keyFn, valueFn) {
  const map = new Map();
  items.forEach(item => {
    const key = keyFn(item);
    const current = map.get(key) || { label: key, value: 0, count: 0 };
    current.value += valueFn(item);
    current.count++;
    map.set(key, current);
  });
  return Array.from(map.values()).sort((a, b) => b.value - a.value);
}

// ---------- METRICS ----------

const paidOrders = () => state.orders.filter(o => o.status === "paid");
const netOf = order => order.total - order.tax;

function mrr() {
  const now = new Date();
  return paidOrders().reduce((sum, order) => {
    const end = new Date(order.date);
    if (order.billing === "yearly") end.setFullYear(end.getFullYear() + 1);
    else end.setMonth(end.getMonth() + 1);
    if (end < now) return sum;
    return sum + (order.billing === "yearly" ? netOf(order) / 12 : netOf(order));
  }, 0);
}

function scanTotals(scans) {
  return scans.reduce((t, s) => ({
    files: t.files + (s.totalFiles || 0),
    bytes: t.bytes + (s.totalSize || 0),
    dupes: t.dupes + (s.duplicates || 0),
    wasted: t.wasted + (s.savedSpace || 0)
  }), { files: 0, bytes: 0, dupes: 0, wasted: 0 });
}

function categoryTotals() {
  const totals = {};
  state.scans.forEach(scan => {
    Object.entries(scan.byCategory || {}).forEach(([cat, v]) => {
      totals[cat] = totals[cat] || { files: 0, duplicates: 0, bytes: 0, wasted: 0 };
      totals[cat].files += v.files;
      totals[cat].duplicates += v.duplicates;
      totals[cat].bytes += v.bytes;
      totals[cat].wasted += v.wasted;
    });
  });
  return totals;
}

// ---------- RENDER: OVERVIEW ----------

function orderRows(orders) {
  if (!orders.length) {
    return `<tbody><tr><td class="empty-cell" colspan="7">Belum ada pesanan. Selesaikan checkout atau muat data demo.</td></tr></tbody>`;
  }
  return `
    <thead><tr><th>ID Pesanan</th><th>Tanggal</th><th>Pelanggan</th><th>Paket</th><th>Pembayaran</th><th class="num">Total</th><th>Status</th></tr></thead>
    <tbody>
      ${orders.map(o => `
        <tr>
          <td><strong>${escapeHTML(o.orderId)}</strong>${o.demo ? ' <span class="tag-demo">demo</span>' : ""}</td>
          <td>${formatDate(o.date, true)}</td>
          <td>${escapeHTML(o.name)}<small>${escapeHTML(o.email)}</small></td>
          <td><span class="badge plan-${escapeHTML(o.plan)}">${escapeHTML(PLANS[o.plan]?.name || o.plan)}</span><small>${o.billing === "yearly" ? "tahunan" : "bulanan"}</small></td>
          <td>${escapeHTML(o.methodLabel || o.method)}</td>
          <td class="num"><strong>${formatRupiah(o.total)}</strong></td>
          <td><span class="badge status-${escapeHTML(o.status)}">${o.status === "paid" ? "lunas" : escapeHTML(o.status)}</span></td>
        </tr>`).join("")}
    </tbody>`;
}

function renderOverview() {
  const paid = paidOrders();
  const revenue = paid.reduce((sum, o) => sum + o.total, 0);
  const totals = scanTotals(state.scans);

  $("#kRevenue").textContent = formatRupiah(revenue);
  $("#kOrders").textContent = paid.length;
  $("#kOrdersSub").textContent = `${paid.filter(o => o.plan === "pro").length} Pro · ${paid.filter(o => o.plan === "team").length} Tim`;
  $("#kAov").textContent = formatRupiah(paid.length ? revenue / paid.length : 0);
  $("#kScans").textContent = state.scans.length;
  $("#kScansSub").textContent = `${totals.files.toLocaleString("id-ID")} file diperiksa`;
  $("#kDupes").textContent = totals.dupes.toLocaleString("id-ID");
  $("#kDupeRate").textContent = `${totals.files ? ((totals.dupes / totals.files) * 100).toFixed(1) : 0}% rasio duplikat`;
  $("#kSaved").textContent = formatSize(totals.wasted);

  $("#revChartLabel").textContent = periodLabel();
  $("#dupChartLabel").textContent = periodLabel();

  renderBarChart($("#overviewRevenueChart"),
    seriesFor(paid, items => items.reduce((s, o) => s + o.total, 0)),
    { format: formatRupiah, short: shortRupiah });

  renderBarChart($("#overviewScanChart"),
    seriesFor(state.scans, items => items.reduce((s, x) => s + (x.duplicates || 0), 0)));

  $("#recentOrdersTable").innerHTML = orderRows(state.orders.slice(0, 5));
}

// ---------- RENDER: SCANS ----------

function renderScans() {
  const totals = scanTotals(state.scans);
  $("#sScans").textContent = state.scans.length;
  $("#sFiles").textContent = totals.files.toLocaleString("id-ID");
  $("#sBytes").textContent = formatSize(totals.bytes);
  $("#sWasted").textContent = formatSize(totals.wasted);

  const series = seriesFor(state.scans, items => items.reduce((s, x) => s + (x.totalFiles || 0), 0))
    .map(point => ({ ...point, second: point.items.reduce((s, x) => s + (x.duplicates || 0), 0) }));
  renderBarChart($("#scanChart"), series, { secondary: { a: "File diperiksa", b: "Duplikat" } });

  const cats = categoryTotals();
  const donutEntries = Object.entries(cats)
    .filter(([, v]) => v.wasted > 0)
    .sort((a, b) => b[1].wasted - a[1].wasted)
    .map(([key, v]) => ({ label: CATEGORY_LABELS[key] || key, value: v.wasted, color: CATEGORY_COLORS[key] || CATEGORY_COLORS.Other }));
  renderDonut($("#categoryDonut"), donutEntries, formatSize);

  const catRows = Object.entries(cats).sort((a, b) => b[1].files - a[1].files);
  $("#categoryTable").innerHTML = catRows.length ? `
    <thead><tr><th>Tipe</th><th class="num">File</th><th class="num">Duplikat</th><th class="num">Rasio</th><th class="num">Terbuang</th></tr></thead>
    <tbody>${catRows.map(([cat, v]) => `
      <tr>
        <td><i class="cat-dot" style="background:${CATEGORY_COLORS[cat] || CATEGORY_COLORS.Other}"></i>${escapeHTML(CATEGORY_LABELS[cat] || cat)}</td>
        <td class="num">${v.files.toLocaleString("id-ID")}</td>
        <td class="num">${v.duplicates.toLocaleString("id-ID")}</td>
        <td class="num">${v.files ? ((v.duplicates / v.files) * 100).toFixed(1) : 0}%</td>
        <td class="num">${formatSize(v.wasted)}</td>
      </tr>`).join("")}
    </tbody>` : `<tbody><tr><td class="empty-cell">Lakukan pemindaian baru untuk mengumpulkan data tipe file.</td></tr></tbody>`;

  const log = [...state.scans].reverse();
  $("#scanTable").innerHTML = log.length ? `
    <thead><tr><th>Pemindaian</th><th>Tanggal</th><th class="num">File</th><th class="num">Data</th><th class="num">Duplikat</th><th class="num">Terbuang</th><th>Paket</th></tr></thead>
    <tbody>${log.slice(0, 20).map(s => `
      <tr>
        <td><strong>#${s.id}</strong>${s.demo ? ' <span class="tag-demo">demo</span>' : ""}</td>
        <td>${formatDate(s.date, true)}</td>
        <td class="num">${s.totalFiles}</td>
        <td class="num">${s.totalSize ? formatSize(s.totalSize) : "-"}</td>
        <td class="num ${s.duplicates ? "text-danger" : ""}">${s.duplicates}</td>
        <td class="num">${formatSize(s.savedSpace)}</td>
        <td>${escapeHTML(PLANS[s.plan]?.name || "-")}</td>
      </tr>`).join("")}
      ${log.length > 20 ? `<tr><td class="empty-cell" colspan="7">Menampilkan 20 terbaru dari ${log.length} pemindaian. Gunakan Ekspor CSV untuk log lengkap.</td></tr>` : ""}
    </tbody>` : `<tbody><tr><td class="empty-cell">Belum ada pemindaian. Pindai file di website atau muat data demo.</td></tr></tbody>`;
}

// ---------- RENDER: SALES ----------

function renderSales() {
  const paid = paidOrders();
  const gross = paid.reduce((s, o) => s + o.total, 0);
  const tax = paid.reduce((s, o) => s + o.tax, 0);

  $("#rGross").textContent = formatRupiah(gross);
  $("#rNet").textContent = formatRupiah(gross - tax);
  $("#rTax").textContent = formatRupiah(tax);
  $("#rDiscount").textContent = formatRupiah(paid.reduce((s, o) => s + (o.discount || 0), 0));
  $("#rMrr").textContent = formatRupiah(mrr());

  $("#salesChartLabel").textContent = `Pendapatan kotor · ${periodLabel()}`;
  renderBarChart($("#salesChart"),
    seriesFor(paid, items => items.reduce((s, o) => s + o.total, 0)),
    { format: formatRupiah, short: shortRupiah });

  const withSub = entries => entries.map(e => ({ ...e, sub: `${e.count} pesanan` }));

  renderBreakdown($("#planBreakdown"),
    withSub(groupSum(paid, o => `${PLANS[o.plan]?.name || o.plan} · ${o.billing === "yearly" ? "tahunan" : "bulanan"}`, o => o.total)), formatRupiah);

  renderBreakdown($("#methodBreakdown"),
    withSub(groupSum(paid, o => ({ qris: "QRIS", va: "Virtual Account", ewallet: "E-Wallet", card: "Kartu" })[o.method] || o.method, o => o.total)),
    formatRupiah);

  renderBreakdown($("#promoBreakdown"),
    groupSum(paid.filter(o => o.promoCode), o => o.promoCode, o => o.discount || 0)
      .map(e => ({ ...e, sub: `Dipakai ${e.count}× · total diskon` })),
    formatRupiah, "Belum ada kode promo yang dipakai.");

  renderBreakdown($("#cityBreakdown"),
    withSub(groupSum(paid, o => o.city || "Tidak diketahui", o => o.total)).slice(0, 8), formatRupiah);
}

// ---------- RENDER: ORDERS ----------

function filteredOrders() {
  const q = $("#orderSearch").value.trim().toLowerCase();
  const plan = $("#planFilter").value;
  return state.orders.filter(o => {
    if (plan && o.plan !== plan) return false;
    if (!q) return true;
    return [o.orderId, o.name, o.email, o.city, o.phone].some(v => String(v || "").toLowerCase().includes(q));
  });
}

function renderOrders() {
  const list = filteredOrders();
  $("#ordersCount").textContent = `${list.length} dari ${state.orders.length} pesanan`;
  $("#ordersTable").innerHTML = orderRows(list);
}

$("#orderSearch").addEventListener("input", renderOrders);
$("#planFilter").addEventListener("change", renderOrders);

// ---------- EXPORTS ----------

const today = () => new Date().toISOString().slice(0, 10);

$("#exportOrders").addEventListener("click", () => {
  downloadCsv(`dedupeguard-pesanan-${today()}.csv`, [
    ["ID Pesanan", "Tanggal", "Nama", "Email", "No HP", "Kota", "Perusahaan", "Paket", "Periode", "Pembayaran", "Promo", "Subtotal", "Diskon", "PPN", "Total", "Status"],
    ...filteredOrders().map(o => [o.orderId, o.date, o.name, o.email, o.phone, o.city, o.company, o.plan, o.billing, o.methodLabel, o.promoCode, o.subtotal, o.discount, o.tax, o.total, o.status])
  ]);
});

$("#exportSales").addEventListener("click", () => {
  const series = seriesFor(paidOrders(), items => items.reduce((s, o) => s + o.total, 0));
  downloadCsv(`dedupeguard-penjualan-${state.period}-${today()}.csv`, [
    ["Periode", "Pesanan", "Pendapatan kotor", "PPN", "Pendapatan bersih"],
    ...series.map(p => {
      const tax = p.items.reduce((s, o) => s + o.tax, 0);
      return [p.label, p.items.length, p.value, tax, p.value - tax];
    })
  ]);
});

$("#exportScans").addEventListener("click", () => {
  downloadCsv(`dedupeguard-pemindaian-${today()}.csv`, [
    ["ID Pemindaian", "Tanggal", "File", "Byte dipindai", "Duplikat", "Kelompok duplikat", "Byte terbuang", "Paket"],
    ...state.scans.map(s => [s.id, s.date, s.totalFiles, s.totalSize || "", s.duplicates, s.groups ?? "", s.savedSpace, s.plan || ""])
  ]);
});

// ---------- DEMO DATA ----------

function random(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(list) {
  return list[random(0, list.length - 1)];
}

async function loadDemoData() {
  const names = ["Rina Putri", "Budi Santoso", "Ayu Lestari", "Dimas Pratama", "Sari Wulandari", "Fajar Nugroho", "Nadia Rahma", "Yoga Saputra", "Intan Permata", "Rizky Maulana", "Dewi Anggraini", "Hendra Wijaya"];
  const cities = ["Semarang", "Jakarta", "Bandung", "Surabaya", "Yogyakarta", "Solo", "Malang", "Denpasar"];
  const methods = [
    ["qris", "QRIS"], ["qris", "QRIS"], ["va", "Virtual Account BCA"], ["va", "Virtual Account Mandiri"],
    ["ewallet", "GoPay"], ["ewallet", "OVO"], ["ewallet", "DANA"], ["card", "VISA •••• 4242"]
  ];
  const promos = ["", "", "", "", "HEMAT20", "DEDUPE10", "WELCOME25K"];

  const orders = safeStorageGet(ORDERS_KEY, []);
  for (let i = 0; i < 48; i++) {
    const date = new Date();
    date.setDate(date.getDate() - random(0, 170));
    date.setHours(random(8, 22), random(0, 59));
    const plan = Math.random() < 0.75 ? "pro" : "team";
    const billing = Math.random() < 0.65 ? "monthly" : "yearly";
    const promo = pick(promos);
    const calc = calculateOrder(plan, billing, promo);
    const [method, methodLabel] = pick(methods);
    const name = pick(names);
    orders.push({
      orderId: "DG-DEMO-" + String(10000 + i),
      date: date.toISOString(),
      plan, billing,
      name,
      email: name.toLowerCase().replace(/\s/g, ".") + "@example.com",
      phone: "08" + random(1000000000, 1999999999),
      company: plan === "team" ? "Studio " + name.split(" ")[1] : "",
      city: pick(cities),
      method, methodLabel,
      promoCode: calc.promo ? promo : "",
      subtotal: calc.subtotal,
      discount: calc.discount,
      tax: calc.tax,
      total: calc.total,
      status: "paid",
      demo: true
    });
  }
  safeStorageSet(ORDERS_KEY, orders);

  const db = await openDatabase();
  const store = db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME);
  const categories = Object.keys(CATEGORY_COLORS);
  const avgSize = { Images: 3e6, Videos: 80e6, Documents: 1.2e6, Audio: 6e6, Archives: 25e6, Code: 2e4, Other: 5e5 };

  for (let i = 0; i < 60; i++) {
    const date = new Date();
    date.setDate(date.getDate() - random(0, 170));
    date.setHours(random(7, 23), random(0, 59));

    const byCategory = {};
    let totalFiles = 0, totalSize = 0, duplicates = 0, savedSpace = 0;
    categories.forEach(cat => {
      if (Math.random() < 0.45) return;
      const files = random(2, cat === "Images" ? 60 : 20);
      const dupes = Math.floor(files * Math.random() * (cat === "Images" || cat === "Documents" ? 0.35 : 0.2));
      const size = Math.round(avgSize[cat] * (0.5 + Math.random()));
      byCategory[cat] = { files, duplicates: dupes, bytes: files * size, wasted: dupes * size };
      totalFiles += files; totalSize += files * size; duplicates += dupes; savedSpace += dupes * size;
    });
    if (!totalFiles) continue;

    store.add({
      date: date.toISOString(),
      totalFiles, totalSize, duplicates,
      groups: Math.max(0, Math.ceil(duplicates / 2)),
      savedSpace,
      plan: pick(["free", "free", "pro", "team"]),
      byCategory,
      demo: true
    });
  }

  await new Promise(resolve => { store.transaction.oncomplete = resolve; });
  db.close();
  await loadData();
  showToast("Data demo dimuat.", "success");
}

async function clearDemoData() {
  safeStorageSet(ORDERS_KEY, safeStorageGet(ORDERS_KEY, []).filter(o => !o.demo));

  const db = await openDatabase();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  store.openCursor().onsuccess = event => {
    const cursor = event.target.result;
    if (!cursor) return;
    if (cursor.value.demo) cursor.delete();
    cursor.continue();
  };
  await new Promise(resolve => { tx.oncomplete = resolve; });
  db.close();
  await loadData();
  showToast("Data demo dihapus.");
}

$("#demoButton").addEventListener("click", loadDemoData);
$("#clearDemo").addEventListener("click", clearDemoData);

// ---------- NAVIGATION ----------

function setView(view) {
  state.view = view;
  $$(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.view === view));
  $$(".view").forEach(section => section.classList.toggle("active", section.id === "view-" + view));
  $("#pageTitle").textContent = VIEW_TITLES[view][0];
  $("#pageSubtitle").textContent = VIEW_TITLES[view][1];
  $("#periodTabs").style.visibility = view === "orders" ? "hidden" : "visible";
  document.body.classList.remove("sidebar-open");
  history.replaceState(null, "", "#" + view);
}

$$(".nav-item").forEach(item => item.addEventListener("click", () => setView(item.dataset.view)));
$$("[data-goto]").forEach(link => link.addEventListener("click", () => setView(link.dataset.goto)));

$$("#periodTabs .seg-btn").forEach(button => {
  button.addEventListener("click", () => {
    state.period = button.dataset.period;
    $$("#periodTabs .seg-btn").forEach(b => b.classList.toggle("active", b === button));
    renderAll();
  });
});

$("#sidebarToggle").addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
$("#sidebarBackdrop").addEventListener("click", () => document.body.classList.remove("sidebar-open"));

function renderAll() {
  const hasDemo = state.orders.some(o => o.demo) || state.scans.some(s => s.demo);
  $("#demoPill").hidden = !hasDemo;
  $("#demoButton").hidden = hasDemo;

  renderOverview();
  renderScans();
  renderSales();
  renderOrders();
}

// Refresh when another tab (website / checkout) changes the data
window.addEventListener("storage", event => {
  if (event.key === ORDERS_KEY) loadData();
});
window.addEventListener("focus", loadData);

$("#logoutButton").addEventListener("click", adminLogout);

// Only admins may open this page: verify the session first
(async () => {
  const hadSession = Boolean(getAdminToken());
  if (!(await isAdminLoggedIn())) {
    location.replace(hadSession ? "admin.html?expired=1" : "admin.html");
    return;
  }
  document.body.classList.remove("auth-pending");
  $("#authGate").hidden = true;

  const initialView = location.hash.slice(1);
  setView(VIEW_TITLES[initialView] ? initialView : "overview");
  loadData();
})();
