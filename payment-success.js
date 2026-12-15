// DEDUPEGUARD - PAYMENT SUCCESS PAGE
// Reads the order saved by checkout.js from localStorage and shows the receipt.

(function () {
  const $ = selector => document.querySelector(selector);

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }

  const orderId = new URLSearchParams(location.search).get("order");
  const orders = safeStorageGet(ORDERS_KEY, []);
  const record = orders.find(order => order.orderId === orderId) || (!orderId ? orders[orders.length - 1] : null);

  if (!record) {
    $("#successCard").hidden = true;
    $("#notFoundCard").hidden = false;
    return;
  }

  const plan = PLANS[record.plan] || PLANS.pro;
  const expires = record.expiresAt ? new Date(record.expiresAt) : null;
  const longDate = date => date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  $("#successPlan").textContent = plan.name;
  $("#successEmail").textContent = record.email;
  $("#goScan").href = `index.html?upgraded=${encodeURIComponent(record.plan)}#scanner`;
  document.title = `Pembayaran Berhasil ${record.orderId} | DedupeGuard`;

  const row = (label, value) => `<div><span>${label}</span><strong>${escapeHTML(value)}</strong></div>`;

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
    <p class="receipt-note">Paket tidak diperpanjang otomatis. Struk demo, tidak ada pembayaran sungguhan.</p>
  `;

  $("#printReceipt").addEventListener("click", () => window.print());
})();
