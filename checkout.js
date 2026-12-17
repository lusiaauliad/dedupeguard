// DEDUPEGUARD - CHECKOUT RINGKASAN PAKET (PEMBAYARAN VIA LYNK.ID)

const $ = selector => document.querySelector(selector);

const params = new URLSearchParams(location.search);
const requestedPlan = PLANS[params.get("plan")] ? params.get("plan") : "pro";
const requestedBilling = params.get("billing") === "yearly" ? "yearly" : "monthly";
const plan = PLANS[requestedPlan];
const price = requestedBilling === "yearly" ? plan.yearly : plan.monthly;
const lynkUrl = getLynkUrl(requestedPlan, requestedBilling);

$("#checkoutDesc").textContent = `Paket ${plan.name} untuk ${requestedBilling === "yearly" ? "1 tahun" : "1 bulan"}.`;

const features = $("#summaryFeatures");
features.innerHTML = "";
plan.features.forEach(feature => {
  const li = document.createElement("li");
  li.textContent = feature;
  features.appendChild(li);
});

$("#summaryPlan").textContent = plan.name;
$("#summaryBilling").textContent = requestedBilling === "yearly" ? "Tahunan" : "Bulanan";
$("#summaryTotal").textContent = formatRupiah(price);

const payLink = $("#payLynk");
const unavailable = $("#payUnavailable");

if (lynkUrl) {
  payLink.href = lynkUrl;
  payLink.hidden = false;
  unavailable.hidden = true;
} else {
  payLink.hidden = true;
  payLink.removeAttribute("href");
  unavailable.hidden = false;
  unavailable.textContent = "Segera hadir";
}
