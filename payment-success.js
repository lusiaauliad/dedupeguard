// DEDUPEGUARD - STRUK PEMBAYARAN (hanya menampilkan data pesanan yang sudah tersimpan)

const $ = selector => document.querySelector(selector);

const successCard = $("#successCard");
const notFoundCard = $("#notFoundCard");
const params = new URLSearchParams(location.search);
const orderId = params.get("order") || "";
const orders = safeStorageGet(ORDERS_KEY, []);
const order = orders.find(item => item.orderId === orderId);

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[char]));
}

function renderReceipt(data) {
  const plan = PLANS[data.plan] || { name: data.plan };
  const billingLabel = data.billing === "yearly" ? "Tahunan" : "Bulanan";
  const dateLabel = new Date(data.date).toLocaleString("id-ID", {
    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"
  });
  const subscription = getSubscription();
  const expiresAt = subscription.orderId === data.orderId && subscription.expiresAt
    ? new Date(subscription.expiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "-";

  const lines = [
    ["ID Pesanan", data.orderId],
    ["Paket", plan.name],
    ["Periode", billingLabel],
    ["Metode", data.methodLabel || data.method || "Lynk.id"],
    ["Tanggal", dateLabel],
    ["Aktif sampai", expiresAt]
  ];
  if (data.discount > 0) lines.push(["Diskon", "-" + formatRupiah(data.discount)]);

  $("#receipt").innerHTML =
    "<h4>Struk Pembayaran</h4>" +
    lines.map(([label, value]) => `<div><span>${label}</span><strong>${escapeHTML(String(value))}</strong></div>`).join("") +
    `<div class="receipt-total"><span>Total</span><strong>${formatRupiah(data.total)}</strong></div>`;
}

if (order) {
  const plan = PLANS[order.plan] || { name: order.plan };
  $("#successPlan").textContent = plan.name;
  renderReceipt(order);
  successCard.hidden = false;
  notFoundCard.hidden = true;
} else {
  successCard.hidden = true;
  notFoundCard.hidden = false;
}

$("#printReceipt").addEventListener("click", () => window.print());
