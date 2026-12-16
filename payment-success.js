// DEDUPEGUARD - PAYMENT SUCCESS PAGE
// Alur Sumopod: baca order_id dari URL, verifikasi ke /api/payment-status,
// dan aktifkan paket hanya kalau status sudah paid.
// Alur demo (tanpa order_id, ?order=DG-...): baca order yang sudah tersimpan di localStorage.

(function () {
  const $ = selector => document.querySelector(selector);

  const PENDING_ORDERS_KEY = "dedupeguard_pending_orders";
  const params = new URLSearchParams(location.search);
  const gatewayOrderId = params.get("order_id");
  const orderId = gatewayOrderId || params.get("order");

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }

  function setBanner(text) {
    const banner = $("#modeBanner");
    if (banner) banner.textContent = text;
  }

  function showOnly(card) {
    [$("#successCard"), $("#pendingCard"), $("#notFoundCard")].forEach(section => {
      if (section) section.hidden = section !== card;
    });
  }

  function findRecord() {
    const orders = safeStorageGet(ORDERS_KEY, []);
    const paidRecord = orders.find(order => order.orderId === orderId);
    if (paidRecord) return paidRecord;

    const pending = safeStorageGet(PENDING_ORDERS_KEY, []);
    return pending.find(order => order.orderId === orderId) || null;
  }

  function renderSuccess(record) {
    const plan = PLANS[record.plan] || PLANS.pro;
    const expires = record.expiresAt ? new Date(record.expiresAt) : null;
    const longDate = date => date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

    $("#successPlan").textContent = plan.name;
    $("#successEmail").textContent = record.email;
    $("#goScan").href = `index.html?upgraded=${encodeURIComponent(record.plan)}#scanner`;
    document.title = `Pembayaran Berhasil ${record.orderId} | DedupeGuard`;

    const row = (label, value) => `<div><span>${label}</span><strong>${escapeHTML(value)}</strong></div>`;
    const note = record.methodLabel === "QRIS Sumopod"
      ? "Paket tidak diperpanjang otomatis. Pembayaran diproses oleh Sumopod (mode sandbox)."
      : "Paket tidak diperpanjang otomatis. Struk demo, tidak ada pembayaran sungguhan.";

    $("#receipt").innerHTML = `
      <h4>Struk Pembayaran</h4>
      ${row("ID Pesanan", record.orderId)}
      ${row("Tanggal", new Date(record.date).toLocaleString("id-ID"))}
      ${row("Nama", record.name)}
      ${row("Email", record.email)}
      ${row("Paket", `${plan.name} (${record.billing === "yearly" ? "tahunan" : "bulanan"})`)}
      ${row("Pembayaran", record.methodLabel)}
      ${row("Subtotal", formatRupiah(record.subtotal))}
      ${record.discount ? row(`Diskon (${record.promoCode})`, "-" + formatRupiah(record.discount)) : ""}
      ${row("PPN 11%", formatRupiah(record.tax))}
      <div class="receipt-total"><span>Total dibayar</span><strong>${formatRupiah(record.total)}</strong></div>
      ${expires ? row("Aktif sampai", longDate(expires)) : ""}
      <p class="receipt-note">${note}</p>
    `;

    showOnly($("#successCard"));
  }

  function activate(record, paidAt) {
    const now = new Date(paidAt || Date.now());
    const paidIso = isNaN(now.getTime()) ? new Date().toISOString() : now.toISOString();
    const expires = new Date(paidIso);
    if (record.billing === "yearly") expires.setFullYear(expires.getFullYear() + 1);
    else expires.setMonth(expires.getMonth() + 1);

    const activated = Object.assign({}, record, {
      status: "paid",
      paidAt: paidIso,
      expiresAt: expires.toISOString()
    });

    // Order baru masuk catatan analytics hanya di sini, setelah status paid.
    const orders = safeStorageGet(ORDERS_KEY, []);
    const index = orders.findIndex(order => order.orderId === activated.orderId);
    if (index === -1) orders.push(activated);
    else orders[index] = activated;
    safeStorageSet(ORDERS_KEY, orders);

    const pending = safeStorageGet(PENDING_ORDERS_KEY, []).filter(order => order.orderId !== activated.orderId);
    safeStorageSet(PENDING_ORDERS_KEY, pending);

    setSubscription({
      plan: activated.plan,
      billing: activated.billing,
      orderId: activated.orderId,
      email: activated.email,
      activatedAt: paidIso,
      expiresAt: activated.expiresAt
    });

    renderSuccess(activated);
  }

  function renderPending(record, message) {
    showOnly($("#pendingCard"));
    $("#pendingOrder").textContent = record.orderId;
    $("#pendingTotal").textContent = formatRupiah(record.total);
    $("#pendingStatus").textContent = message || "Status belum dikonfirmasi.";
    document.title = `Menunggu Pembayaran ${record.orderId} | DedupeGuard`;
  }

  let checking = false;

  async function checkStatus() {
    if (checking) return;
    const button = $("#recheckPayment");
    const record = findRecord();
    if (!record) {
      showOnly($("#notFoundCard"));
      return;
    }
    if (record.status === "paid") {
      renderSuccess(record);
      return;
    }

    checking = true;
    if (button) button.disabled = true;
    renderPending(record, "Memeriksa status pembayaran ke Sumopod...");

    const statusQuery = "order_id=" + encodeURIComponent(record.orderId)
      + (record.paymentId ? "&payment_id=" + encodeURIComponent(record.paymentId) : "");
    let response = null;
    try {
      response = await fetch("/api/payment-status?" + statusQuery);
    } catch (error) {
      response = null;
    }

    let result = {};
    if (response) {
      try {
        result = await response.json();
      } catch (error) {
        result = {};
      }
    }

    if (response && response.ok && result.paid === true) {
      setBanner(result.mode === "live"
        ? "Pembayaran diproses aman oleh Sumopod."
        : "Mode sandbox Sumopod: pembayaran uji, tidak ada uang sungguhan.");
      activate(record, result.paidAt);
    } else {
      let message = "Status belum terkonfirmasi. Kalau sudah bayar, tunggu sebentar lalu cek ulang.";
      if (!response) message = "Server belum bisa dihubungi. Coba cek ulang beberapa saat lagi.";
      else if (result.message) message = result.message;
      renderPending(record, message);
    }

    if (button) button.disabled = false;
    checking = false;
  }

  $("#printReceipt").addEventListener("click", () => window.print());
  $("#recheckPayment").addEventListener("click", checkStatus);

  if (gatewayOrderId) {
    setBanner("Mode sandbox Sumopod: pembayaran uji, tidak ada uang sungguhan.");
    checkStatus();
  } else {
    setBanner("Mode demo: tidak ada uang yang ditarik. Struk ini hanya untuk simulasi.");
    const orders = safeStorageGet(ORDERS_KEY, []);
    const demoRecord = orderId
      ? orders.find(order => order.orderId === orderId)
      : orders[orders.length - 1];

    if (!demoRecord) {
      showOnly($("#notFoundCard"));
    } else if (demoRecord.status === "paid") {
      renderSuccess(demoRecord);
    } else {
      renderPending(demoRecord, "Order ini belum lunas.");
    }
  }
})();
