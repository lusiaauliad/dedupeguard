// DEDUPEGUARD - CHECKOUT (DEMO MODE)
// No real payment is processed. Card numbers are never stored.

const params = new URLSearchParams(location.search);

const state = {
  plan: PLANS[params.get("plan")] && params.get("plan") !== "free" ? params.get("plan") : "pro",
  billing: params.get("billing") === "yearly" ? "yearly" : "monthly",
  promoCode: "",
  step: 1,
  method: "qris"
};

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

let toastTimer;
function showToast(message, type = "info") {
  const toast = $("#toast");
  toast.textContent = message;
  toast.className = "toast show " + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = "toast"; }, 3200);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

// ---------- ORDER SUMMARY ----------

function currentOrder() {
  return calculateOrder(state.plan, state.billing, state.promoCode);
}

function renderSummary() {
  const order = currentOrder();

  $$('input[name="plan"]').forEach(input => { input.checked = input.value === state.plan; });
  $$(".summary-card .billing-option").forEach(button => {
    button.classList.toggle("active", button.dataset.billing === state.billing);
  });

  $("#summaryFeatures").innerHTML = order.plan.features
    .map(feature => `<li>${escapeHTML(feature)}</li>`).join("");

  $("#lineLabel").textContent = `${order.plan.name} · ${state.billing === "yearly" ? "Yearly" : "Monthly"}`;
  $("#lineSubtotal").textContent = formatRupiah(order.subtotal);
  $("#lineTax").textContent = formatRupiah(order.tax);
  $("#lineTotal").textContent = formatRupiah(order.total);

  $("#discountLine").hidden = !order.promo;
  if (order.promo) {
    $("#discountLabel").textContent = `Promo ${state.promoCode} (${order.promo.label})`;
    $("#lineDiscount").textContent = "-" + formatRupiah(order.discount);
  }

  $("#savingNote").textContent = order.yearlySaving
    ? `You save ${formatRupiah(order.yearlySaving)} compared to monthly billing.`
    : "";

  const renew = new Date();
  if (state.billing === "yearly") renew.setFullYear(renew.getFullYear() + 1);
  else renew.setMonth(renew.getMonth() + 1);
  $("#renewNote").textContent = `Renews on ${renew.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}. Cancel anytime.`;

  $("#payButton").textContent = `Pay ${formatRupiah(order.total)}`;
  $("#qrisAmount").textContent = formatRupiah(order.total);

  history.replaceState(null, "", `?plan=${state.plan}&billing=${state.billing}`);
  drawQris();
  updateVa();
}

$$('input[name="plan"]').forEach(input => {
  input.addEventListener("change", () => {
    state.plan = input.value;
    renderSummary();
  });
});

$$(".summary-card .billing-option").forEach(button => {
  button.addEventListener("click", () => {
    state.billing = button.dataset.billing;
    renderSummary();
  });
});

$("#applyPromo").addEventListener("click", applyPromo);
$("#promoInput").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    applyPromo();
  }
});

function applyPromo() {
  const code = $("#promoInput").value.trim().toUpperCase();
  const msg = $("#promoMsg");

  if (!code) {
    state.promoCode = "";
    msg.textContent = "Promo removed.";
    msg.className = "promo-msg";
  } else if (PROMO_CODES[code]) {
    state.promoCode = code;
    msg.textContent = `✓ ${code} applied: ${PROMO_CODES[code].label}`;
    msg.className = "promo-msg ok";
  } else {
    state.promoCode = "";
    msg.textContent = "Invalid promo code.";
    msg.className = "promo-msg bad";
  }
  renderSummary();
}

// ---------- STEPS ----------

function goToStep(step) {
  state.step = step;
  $$(".stepper li").forEach(li => {
    const n = Number(li.dataset.step);
    li.classList.toggle("active", n === step);
    li.classList.toggle("done", n < step);
  });
  $$(".step-panel").forEach(panel => {
    panel.classList.toggle("active", Number(panel.dataset.panel) === step);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------- VALIDATION ----------

function setError(input, message) {
  const field = input.closest(".field");
  const error = field ? field.querySelector(".error") : null;
  input.classList.toggle("invalid", Boolean(message));
  input.setAttribute("aria-invalid", message ? "true" : "false");
  if (error) error.textContent = message || "";
  return !message;
}

const validators = {
  fullName: value => value.trim().length >= 3 ? "" : "Please enter your full name.",
  email: value => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? "" : "Please enter a valid email address.",
  phone: value => /^(\+62|62|0)8\d{7,12}$/.test(value.replace(/[\s-]/g, "")) ? "" : "Use an Indonesian number, e.g. 081234567890.",
  city: value => value.trim().length >= 2 ? "" : "Please enter your city.",
  walletPhone: value => /^(\+62|62|0)8\d{7,12}$/.test(value.replace(/[\s-]/g, "")) ? "" : "Enter the phone number linked to your e-wallet.",
  cardName: value => value.trim().length >= 3 ? "" : "Enter the name printed on the card.",
  cardNumber: value => luhnValid(value) ? "" : "Card number is not valid.",
  cardExpiry: value => expiryError(value),
  cardCvc: value => /^\d{3,4}$/.test(value) ? "" : "CVC must be 3–4 digits."
};

function validateFields(ids) {
  let firstInvalid = null;
  ids.forEach(id => {
    const input = document.getElementById(id);
    const ok = setError(input, validators[id](input.value));
    if (!ok && !firstInvalid) firstInvalid = input;
  });
  if (firstInvalid) firstInvalid.focus();
  return !firstInvalid;
}

Object.keys(validators).forEach(id => {
  const input = document.getElementById(id);
  input.addEventListener("blur", () => {
    if (input.value) setError(input, validators[id](input.value));
  });
  input.addEventListener("input", () => {
    if (input.classList.contains("invalid")) setError(input, validators[id](input.value));
  });
});

function luhnValid(value) {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

function expiryError(value) {
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return "Use MM/YY format.";
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return "Month must be 01–12.";
  const now = new Date();
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);
  if (endOfMonth < now) return "This card has expired.";
  return "";
}

function cardBrand(digits) {
  if (/^4/.test(digits)) return "VISA";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "MASTERCARD";
  if (/^35/.test(digits)) return "JCB";
  if (/^3[47]/.test(digits)) return "AMEX";
  return "";
}

// Input formatting
$("#cardNumber").addEventListener("input", event => {
  const digits = event.target.value.replace(/\D/g, "").slice(0, 19);
  event.target.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
  $("#cardBrand").textContent = cardBrand(digits);
});

$("#cardExpiry").addEventListener("input", event => {
  let digits = event.target.value.replace(/\D/g, "").slice(0, 4);
  if (digits.length >= 3) digits = digits.slice(0, 2) + "/" + digits.slice(2);
  event.target.value = digits;
});

$("#cardCvc").addEventListener("input", event => {
  event.target.value = event.target.value.replace(/\D/g, "").slice(0, 4);
});

$("#cardName").addEventListener("input", event => {
  event.target.value = event.target.value.toUpperCase();
});

// ---------- STEP NAVIGATION ----------

$("#toPayment").addEventListener("click", () => {
  if (validateFields(["fullName", "email", "phone", "city"])) {
    if (!$("#walletPhone").value) $("#walletPhone").value = $("#phone").value;
    goToStep(2);
  }
});

$("#backToDetails").addEventListener("click", () => goToStep(1));

// Pressing Enter in step 1 should go to step 2, not submit
$('[data-panel="1"]').addEventListener("keydown", event => {
  if (event.key === "Enter" && event.target.tagName === "INPUT") {
    event.preventDefault();
    $("#toPayment").click();
  }
});

// ---------- PAYMENT METHODS ----------

$$('input[name="method"]').forEach(input => {
  input.addEventListener("change", () => {
    state.method = input.value;
    $$(".method-panel").forEach(panel => {
      panel.classList.toggle("active", panel.dataset.method === state.method);
    });
  });
});

const orderSeed = Date.now();
const orderId = "DG-" + new Date().toISOString().slice(2, 10).replace(/-/g, "") +
  "-" + String(orderSeed).slice(-5);

function updateVa() {
  const prefixes = { BCA: "39012", BNI: "98810", BRI: "26215", Mandiri: "89608", Permata: "85920" };
  const bank = $("#bank").value;
  const tail = String(orderSeed).slice(-6) + String(currentOrder().total).slice(-3).padStart(3, "0");
  $("#vaNumber").textContent = `${prefixes[bank]} ${tail.slice(0, 4)} ${tail.slice(4)}`;
}

$("#bank").addEventListener("change", updateVa);

$("#copyVa").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#vaNumber").textContent.replace(/\s/g, ""));
    showToast("Virtual account number copied.", "success");
  } catch (error) {
    showToast("Copy failed. Please copy manually.", "warning");
  }
});

// Demo QR pattern (not a real payable QRIS code)
function drawQris() {
  const canvas = $("#qrisCanvas");
  const ctx = canvas.getContext("2d");
  const cells = 29;
  const size = canvas.width / cells;
  let seed = currentOrder().total + orderSeed % 100000;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#202b3c";

  const inFinder = (x, y) =>
    (x < 8 && y < 8) || (x > cells - 9 && y < 8) || (x < 8 && y > cells - 9);

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      if (!inFinder(x, y) && random() > 0.52) {
        ctx.fillRect(x * size, y * size, size, size);
      }
    }
  }

  [[0, 0], [cells - 7, 0], [0, cells - 7]].forEach(([fx, fy]) => {
    ctx.fillStyle = "#202b3c";
    ctx.fillRect(fx * size, fy * size, 7 * size, 7 * size);
    ctx.fillStyle = "#fff";
    ctx.fillRect((fx + 1) * size, (fy + 1) * size, 5 * size, 5 * size);
    ctx.fillStyle = "#3478d4";
    ctx.fillRect((fx + 2) * size, (fy + 2) * size, 3 * size, 3 * size);
  });
}

let qrisSeconds = 15 * 60;
const qrisInterval = setInterval(() => {
  qrisSeconds = Math.max(0, qrisSeconds - 1);
  const m = String(Math.floor(qrisSeconds / 60)).padStart(2, "0");
  const s = String(qrisSeconds % 60).padStart(2, "0");
  $("#qrisTimer").textContent = `${m}:${s}`;
  if (qrisSeconds === 0) clearInterval(qrisInterval);
}, 1000);

// ---------- SUBMIT ----------

$("#checkoutForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!validateFields(["fullName", "email", "phone", "city"])) {
    goToStep(1);
    return;
  }

  const methodFields = {
    qris: [],
    va: [],
    ewallet: ["walletPhone"],
    card: ["cardName", "cardNumber", "cardExpiry", "cardCvc"]
  };
  if (!validateFields(methodFields[state.method])) return;

  if (state.method === "qris" && qrisSeconds === 0) {
    showToast("The QR code expired. Refresh the page to get a new one.", "warning");
    return;
  }

  if (!$("#agree").checked) {
    $("#agreeError").textContent = "Please accept the terms to continue.";
    $("#agree").focus();
    return;
  }
  $("#agreeError").textContent = "";

  await simulatePayment();
});

$("#agree").addEventListener("change", () => {
  if ($("#agree").checked) $("#agreeError").textContent = "";
});

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function simulatePayment() {
  const overlay = $("#processing");
  const text = $("#processingText");
  const payButton = $("#payButton");
  payButton.disabled = true;
  overlay.hidden = false;

  const messages = {
    qris: ["Waiting for QRIS payment...", "Payment detected, verifying..."],
    va: ["Checking bank transfer...", "Transfer received, verifying..."],
    ewallet: ["Sending payment request to your e-wallet...", "Payment approved, verifying..."],
    card: ["Contacting card issuer...", "Authorizing payment..."]
  };

  for (const message of messages[state.method]) {
    text.textContent = message;
    await wait(1100);
  }
  text.textContent = "Activating your plan...";
  await wait(700);

  // Demo rule: card numbers ending in 0002 are declined (to test the failure flow)
  const digits = $("#cardNumber").value.replace(/\D/g, "");
  if (state.method === "card" && digits.endsWith("0002")) {
    overlay.hidden = true;
    payButton.disabled = false;
    setError($("#cardNumber"), "Your card was declined. Try another card or payment method.");
    showToast("Payment declined.", "warning");
    return;
  }

  const order = currentOrder();
  const now = new Date();
  const expires = new Date(now);
  if (state.billing === "yearly") expires.setFullYear(expires.getFullYear() + 1);
  else expires.setMonth(expires.getMonth() + 1);

  const methodLabel = {
    qris: "QRIS",
    va: `Virtual Account ${$("#bank").value}`,
    ewallet: document.querySelector('input[name="wallet"]:checked').value,
    card: `${cardBrand(digits) || "Card"} •••• ${digits.slice(-4)}`
  }[state.method];

  const record = {
    orderId,
    date: now.toISOString(),
    plan: state.plan,
    billing: state.billing,
    name: $("#fullName").value.trim(),
    email: $("#email").value.trim(),
    phone: $("#phone").value.trim(),
    company: $("#company").value.trim(),
    city: $("#city").value.trim(),
    method: state.method,
    methodLabel,
    promoCode: order.promo ? state.promoCode : "",
    subtotal: order.subtotal,
    discount: order.discount,
    tax: order.tax,
    total: order.total,
    status: "paid"
  };

  const orders = safeStorageGet(ORDERS_KEY, []);
  orders.push(record);
  safeStorageSet(ORDERS_KEY, orders);

  setSubscription({
    plan: state.plan,
    billing: state.billing,
    orderId,
    email: record.email,
    activatedAt: now.toISOString(),
    expiresAt: expires.toISOString()
  });

  overlay.hidden = true;
  showSuccess(record, expires);
}

function showSuccess(record, expires) {
  goToStep(3);
  $$(".stepper li").forEach(li => li.classList.add("done"));
  $("#checkoutForm").hidden = true;
  $("#summaryCard").hidden = true;
  $("#successCard").hidden = false;
  $("#checkoutGrid").classList.add("single");

  $("#successPlan").textContent = PLANS[record.plan].name;
  $("#successEmail").textContent = record.email;
  $("#goScan").href = `index.html?upgraded=${record.plan}#scanner`;

  const row = (label, value) => `<div><span>${label}</span><strong>${escapeHTML(value)}</strong></div>`;
  $("#receipt").innerHTML = `
    <h4>Receipt</h4>
    ${row("Order ID", record.orderId)}
    ${row("Date", new Date(record.date).toLocaleString("id-ID"))}
    ${row("Customer", record.name)}
    ${row("Email", record.email)}
    ${row("Plan", `${PLANS[record.plan].name} (${record.billing})`)}
    ${row("Payment", record.methodLabel)}
    ${row("Subtotal", formatRupiah(record.subtotal))}
    ${record.discount ? row(`Discount (${record.promoCode})`, "-" + formatRupiah(record.discount)) : ""}
    ${row("PPN 11%", formatRupiah(record.tax))}
    <div class="receipt-total"><span>Total paid</span><strong>${formatRupiah(record.total)}</strong></div>
    ${row("Active until", expires.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }))}
    <p class="receipt-note">Demo receipt — no real payment was charged.</p>
  `;
}

$("#printReceipt").addEventListener("click", () => window.print());

// ---------- INIT ----------

renderSummary();
