// DEDUPEGUARD - MAIN PAGE SCRIPT

const fileInput = document.getElementById("fileInput");
const folderInput = document.getElementById("folderInput");
const dropZone = document.getElementById("dropZone");
const scanButton = document.getElementById("scanButton");
const scanStatus = document.getElementById("scanStatus");
const fileList = document.getElementById("fileList");
const selectedPanel = document.getElementById("selectedPanel");
const selectedList = document.getElementById("selectedList");
const selectedSummary = document.getElementById("selectedSummary");
const clearSelectionButton = document.getElementById("clearSelection");
const progressWrap = document.getElementById("progressWrap");
const progressFill = document.getElementById("progressFill");
const resultsTools = document.getElementById("resultsTools");
const exportButton = document.getElementById("exportButton");
const limitNote = document.getElementById("limitNote");

const totalFilesElement = document.getElementById("totalFiles");
const duplicateCountElement = document.getElementById("duplicateCount");
const savingPercentElement = document.getElementById("savingPercent");
const savingBarElement = document.getElementById("savingBar");
const savingCaptionElement = document.getElementById("savingCaption");

let selectedFiles = [];
let scanResults = [];
let activeFilter = "all";
let isScanning = false;

// ---------- UTILITIES ----------

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB";
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function displayName(file) {
  return file.webkitRelativePath || file.name;
}

function fileKey(file) {
  return displayName(file) + "|" + file.size + "|" + file.lastModified;
}

let toastTimer;
function showToast(message, type = "info") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = "toast show " + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.className = "toast";
  }, 3200);
}


// In-page confirmation dialog (works everywhere, including sandboxed previews)
function confirmDialog(message, okLabel = "Ya, lanjutkan") {
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "confirm-overlay";
    overlay.innerHTML = `
      <div class="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="confirmText">
        <p id="confirmText"></p>
        <div class="confirm-actions">
          <button type="button" class="secondary-button small" data-answer="no">Batal</button>
          <button type="button" class="primary-button small" data-answer="yes"></button>
        </div>
      </div>`;
    overlay.querySelector("#confirmText").textContent = message;
    overlay.querySelector('[data-answer="yes"]').textContent = okLabel;

    const close = answer => {
      overlay.remove();
      document.removeEventListener("keydown", onKey);
      resolve(answer);
    };
    const onKey = event => { if (event.key === "Escape") close(false); };

    overlay.addEventListener("click", event => {
      if (event.target === overlay) close(false);
      const button = event.target.closest("[data-answer]");
      if (button) close(button.dataset.answer === "yes");
    });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(overlay);
    overlay.querySelector('[data-answer="yes"]').focus();
  });
}

// ---------- NAVIGATION ----------

const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

menuToggle.addEventListener("click", () => {
  const open = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
});

mainNav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

// ---------- FILE SELECTION ----------

function addFiles(files) {
  if (isScanning) return;

  const plan = getCurrentPlan();
  const existing = new Set(selectedFiles.map(fileKey));
  let skipped = 0;
  let overLimit = 0;

  Array.from(files).forEach(file => {
    const key = fileKey(file);
    if (existing.has(key)) {
      skipped++;
      return;
    }
    if (selectedFiles.length >= plan.fileLimit) {
      overLimit++;
      return;
    }
    existing.add(key);
    selectedFiles.push(file);
  });

  if (overLimit > 0) {
    showToast(
      `Paket ${plan.name} maksimal ${plan.fileLimit} file per pemindaian. ${overLimit} file tidak ditambahkan. Upgrade ke Pro untuk pemindaian tanpa batas.`,
      "warning"
    );
  } else if (skipped > 0) {
    showToast(`${skipped} file sudah ada di daftar dan dilewati.`);
  }

  resetResults();
  renderSelection();
}

function renderSelection() {
  scanButton.disabled = selectedFiles.length === 0 || isScanning;
  selectedPanel.hidden = selectedFiles.length === 0;

  if (selectedFiles.length === 0) {
    scanStatus.textContent = "";
    return;
  }

  const totalSize = selectedFiles.reduce((sum, file) => sum + file.size, 0);
  selectedSummary.textContent =
    `${selectedFiles.length} file dipilih · ${formatSize(totalSize)}`;

  const preview = selectedFiles.slice(0, 50);
  selectedList.innerHTML = preview.map((file, index) => `
    <span class="file-chip" title="${escapeHTML(displayName(file))}">
      ${escapeHTML(file.name)}
      <button aria-label="Hapus ${escapeHTML(file.name)}" data-index="${index}">×</button>
    </span>
  `).join("") + (selectedFiles.length > preview.length
    ? `<span class="file-chip more">+${selectedFiles.length - preview.length} lainnya</span>`
    : "");

  scanStatus.textContent = `${selectedFiles.length} file siap dipindai.`;
}

selectedList.addEventListener("click", event => {
  const button = event.target.closest("button[data-index]");
  if (!button || isScanning) return;
  selectedFiles.splice(Number(button.dataset.index), 1);
  resetResults();
  renderSelection();
});

clearSelectionButton.addEventListener("click", () => {
  if (isScanning) return;
  selectedFiles = [];
  resetResults();
  renderSelection();
});

function resetResults() {
  scanResults = [];
  resultsTools.hidden = true;
  fileList.innerHTML = selectedFiles.length
    ? `<p class="empty-state">${selectedFiles.length} file dipilih. Klik <strong>Pindai File</strong> untuk mulai.</p>`
    : `<p class="empty-state">Belum ada file yang dipindai.</p>`;
}

fileInput.addEventListener("change", event => {
  addFiles(event.target.files);
  fileInput.value = "";
});

folderInput.addEventListener("change", event => {
  addFiles(event.target.files);
  folderInput.value = "";
});

document.querySelector('label[for="folderInput"]').addEventListener("click", event => {
  if (!isPaidPlan()) {
    event.preventDefault();
    showToast("Pindai folder adalah fitur Pro. Upgrade untuk membukanya.", "warning");
    document.getElementById("pricing").scrollIntoView({ behavior: "smooth" });
  }
});

["dragenter", "dragover"].forEach(type => {
  dropZone.addEventListener(type, event => {
    event.preventDefault();
    dropZone.classList.add("dragover");
  });
});

["dragleave", "dragend"].forEach(type => {
  dropZone.addEventListener(type, event => {
    if (!dropZone.contains(event.relatedTarget)) {
      dropZone.classList.remove("dragover");
    }
  });
});

dropZone.addEventListener("drop", event => {
  event.preventDefault();
  dropZone.classList.remove("dragover");
  addFiles(event.dataTransfer.files);
});

dropZone.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});

// Prevent the browser from opening a file dropped outside the drop zone
window.addEventListener("dragover", event => event.preventDefault());
window.addEventListener("drop", event => event.preventDefault());

// ---------- SCANNING ----------

async function createFileHash(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function setProgress(done, total) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  progressFill.style.width = percent + "%";
}

async function scanFiles() {
  if (selectedFiles.length === 0 || isScanning) return;

  if (!window.crypto || !crypto.subtle) {
    scanStatus.textContent =
      "Browser memblokir hashing di sini. Buka halaman lewat Live Server (http://localhost) atau HTTPS.";
    return;
  }

  isScanning = true;
  scanButton.disabled = true;
  scanButton.textContent = "Memindai...";
  progressWrap.hidden = false;
  setProgress(0, selectedFiles.length);
  fileList.innerHTML = `<p class="empty-state">Sedang memindai file...</p>`;

  try {
    // Step 1: group by size. Files with a unique size cannot be duplicates,
    // so only files that share a size need to be hashed.
    const sizeCount = new Map();
    selectedFiles.forEach(file => {
      sizeCount.set(file.size, (sizeCount.get(file.size) || 0) + 1);
    });

    const hashMap = new Map();
    const results = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      scanStatus.textContent =
        `Memeriksa file ${i + 1} dari ${selectedFiles.length}: ${file.name}`;

      let hash = null;
      if (sizeCount.get(file.size) > 1) {
        hash = await createFileHash(file);
      }

      const original = hash ? hashMap.get(hash) : undefined;
      const duplicate = Boolean(original);

      if (hash && !duplicate) {
        hashMap.set(hash, displayName(file));
      }

      results.push({
        name: displayName(file),
        size: file.size,
        type: file.type || "unknown",
        hash,
        duplicate,
        original: duplicate ? original : null
      });

      setProgress(i + 1, selectedFiles.length);
    }

    scanResults = results;
    activeFilter = "all";
    document.querySelectorAll(".filter-tab").forEach(tab => {
      tab.classList.toggle("active", tab.dataset.filter === "all");
    });

    displayResults();
    updateOverview();

    try {
      await saveScanHistory(scanResults);
      await loadScanHistory();
    } catch (error) {
      console.warn("Riwayat gagal disimpan:", error);
    }

    const duplicates = scanResults.filter(file => file.duplicate).length;
    scanStatus.textContent = duplicates
      ? `Pemindaian selesai: ${duplicates} duplikat ditemukan.`
      : "Pemindaian selesai: tidak ada duplikat.";
  } catch (error) {
    console.error(error);
    scanStatus.textContent =
      "Gagal memindai file. Mungkin ada file yang terlalu besar atau tidak bisa dibaca. Coba lagi.";
  } finally {
    isScanning = false;
    scanButton.disabled = selectedFiles.length === 0;
    scanButton.textContent = "Pindai File";
    setTimeout(() => { progressWrap.hidden = true; }, 600);
  }
}

scanButton.addEventListener("click", scanFiles);

// ---------- RESULTS ----------

function getStats(results) {
  const duplicateFiles = results.filter(file => file.duplicate);
  const totalSize = results.reduce((sum, file) => sum + file.size, 0);
  const savedSpace = duplicateFiles.reduce((sum, file) => sum + file.size, 0);
  return { duplicateFiles, totalSize, savedSpace };
}

function updateOverview() {
  const { duplicateFiles, totalSize, savedSpace } = getStats(scanResults);
  const percent = totalSize ? Math.round((savedSpace / totalSize) * 100) : 0;

  totalFilesElement.textContent = scanResults.length;
  duplicateCountElement.textContent = duplicateFiles.length;
  savingPercentElement.textContent = percent + "%";
  savingBarElement.style.width = percent + "%";
  savingCaptionElement.textContent = scanResults.length
    ? `${formatSize(savedSpace)} dari ${formatSize(totalSize)} adalah duplikat dan bisa dikosongkan.`
    : "Pindai file untuk melihat berapa banyak ruang yang terbuang karena duplikat.";
}

function displayResults() {
  const { duplicateFiles, savedSpace } = getStats(scanResults);
  resultsTools.hidden = scanResults.length === 0;

  const plan = getCurrentPlan();
  const previewLimit = plan.duplicatePreviewLimit;
  const sortedDuplicates = duplicateFiles.slice().sort((a, b) => b.size - a.size);
  const shownDuplicates = new Set(previewLimit === Infinity ? duplicateFiles : sortedDuplicates.slice(0, previewLimit));
  const hiddenDuplicates = previewLimit === Infinity ? [] : sortedDuplicates.slice(previewLimit);
  const hiddenSize = hiddenDuplicates.reduce((sum, file) => sum + file.size, 0);

  const visible = scanResults.filter(file => {
    if (activeFilter === "duplicate" && !file.duplicate) return false;
    if (activeFilter === "original" && file.duplicate) return false;
    if (file.duplicate && !shownDuplicates.has(file)) return false;
    return true;
  });

  const groupCount = new Set(duplicateFiles.map(file => file.hash)).size;

  const recommendation = duplicateFiles.length
    ? `Ditemukan ${duplicateFiles.length} file duplikat dalam ${groupCount} kelompok. Simpan satu salinan dari tiap kelompok dan hapus sisanya untuk mengosongkan ${formatSize(savedSpace)}. Periksa dulu sebelum menghapus.`
    : "Tidak ada file duplikat. Semua file yang kamu pilih unik.";

  fileList.innerHTML = `
    <div class="result-summary">
      <div>
        <strong>${scanResults.length}</strong>
        <span>Total file</span>
      </div>
      <div>
        <strong>${duplicateFiles.length}</strong>
        <span>Duplikat ditemukan</span>
      </div>
      <div>
        <strong>${formatSize(savedSpace)}</strong>
        <span>Potensi ruang dihemat</span>
      </div>
    </div>

    <div class="result-list">
      ${visible.length ? visible.map(file => `
        <div class="file-row">
          <div class="file-info">
            <span class="file-symbol">▤</span>
            <div>
              <strong title="${escapeHTML(file.name)}">${escapeHTML(file.name)}</strong>
              <small>
                ${formatSize(file.size)}
                ${file.duplicate ? ` · salinan dari <em>${escapeHTML(file.original)}</em>` : ""}
              </small>
            </div>
          </div>
          <span class="file-status ${file.duplicate ? "duplicate" : "original"}">
            ${file.duplicate ? "Duplikat" : "Asli"}
          </span>
        </div>
      `).join("") : (hiddenDuplicates.length ? "" : `<p class="empty-state">Tidak ada file di filter ini.</p>`)}
      ${hiddenDuplicates.length ? `
        <a class="locked-duplicates" href="#pricing">
          <span class="locked-icon">🔒</span>
          <span>+${hiddenDuplicates.length} duplikat lagi (${formatSize(hiddenSize)}). Buka semua dengan Pro</span>
        </a>
      ` : ""}
    </div>

    <div class="recommendation">
      <strong>✦ Rekomendasi Pintar</strong>
      <p>${recommendation}</p>
    </div>
  `;
}

document.querySelectorAll(".filter-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    activeFilter = tab.dataset.filter;
    document.querySelectorAll(".filter-tab").forEach(other => {
      other.classList.toggle("active", other === tab);
    });
    displayResults();
  });
});

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

exportButton.addEventListener("click", () => {
  if (!isPaidPlan()) {
    showToast("Ekspor CSV adalah fitur Pro. Upgrade untuk membukanya.", "warning");
    document.getElementById("pricing").scrollIntoView({ behavior: "smooth" });
    return;
  }
  if (!scanResults.length) return;

  const rows = [["File", "Ukuran (byte)", "Ukuran", "Status", "File asli", "SHA-256"]];
  scanResults.forEach(file => {
    rows.push([
      file.name,
      file.size,
      formatSize(file.size),
      file.duplicate ? "Duplikat" : "Asli",
      file.original || "",
      file.hash || "(ukuran unik - tidak di-hash)"
    ]);
  });

  const csv = rows.map(row => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dedupeguard-laporan-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Laporan berhasil diunduh.", "success");
});

// ---------- LOCAL SCAN HISTORY (INDEXEDDB) ----------

const DB_NAME = "DedupeGuardDB";
const STORE_NAME = "scanHistory";

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB not supported"));
      return;
    }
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

async function saveScanHistory(results) {
  const db = await openDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const { duplicateFiles, savedSpace, totalSize } = getStats(results);

  const byCategory = {};
  results.forEach(file => {
    const category = fileCategory(file);
    byCategory[category] = byCategory[category] || { files: 0, duplicates: 0, bytes: 0, wasted: 0 };
    byCategory[category].files++;
    byCategory[category].bytes += file.size;
    if (file.duplicate) {
      byCategory[category].duplicates++;
      byCategory[category].wasted += file.size;
    }
  });

  transaction.objectStore(STORE_NAME).add({
    date: new Date().toISOString(),
    totalFiles: results.length,
    totalSize,
    duplicates: duplicateFiles.length,
    groups: new Set(duplicateFiles.map(file => file.hash)).size,
    savedSpace,
    plan: getSubscription().plan,
    byCategory
  });

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}

async function loadScanHistory() {
  const historyList = document.getElementById("historyList");

  try {
    const db = await openDatabase();
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => {
      let history = request.result.reverse();
      const historyLimit = getCurrentPlan().historyLimit ?? Infinity;
      const limited = history.length > historyLimit;
      if (limited) history = history.slice(0, historyLimit);

      if (history.length === 0) {
        historyList.innerHTML = '<p class="empty-state">Belum ada riwayat pemindaian.</p>';
        db.close();
        return;
      }

      historyList.innerHTML = history.map(item => `
        <div class="history-row">
          <div>
            <strong>Pemindaian #${item.id}</strong>
            <small>${new Date(item.date).toLocaleString("id-ID")}</small>
            <small>${item.totalFiles} file diperiksa</small>
          </div>
          <div class="history-right">
            <strong class="${item.duplicates ? "text-danger" : "text-success"}">${item.duplicates} duplikat</strong>
            <small>${formatSize(item.savedSpace)} bisa dihemat</small>
          </div>
        </div>
      `).join("") + (limited
        ? `<p class="history-limit">Paket Gratis menampilkan ${historyLimit} pemindaian terakhir. <a href="#pricing">Upgrade</a> untuk melihat semua riwayat.</p>`
        : "");

      db.close();
    };

    request.onerror = () => {
      historyList.textContent = "Gagal memuat riwayat pemindaian.";
      db.close();
    };
  } catch (error) {
    console.error(error);
    historyList.innerHTML = '<p class="empty-state">Database tidak tersedia di browser ini.</p>';
  }
}

document.getElementById("clearHistory").addEventListener("click", async () => {
  if (!(await confirmDialog("Yakin ingin menghapus semua riwayat pemindaian?", "Hapus riwayat"))) return;

  try {
    const db = await openDatabase();
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).clear();
    transaction.oncomplete = () => {
      db.close();
      loadScanHistory();
      showToast("Riwayat pemindaian dihapus.", "success");
    };
  } catch (error) {
    showToast("Gagal menghapus riwayat.", "warning");
  }
});

// ---------- PRICING & SUBSCRIPTION ----------

let billing = "monthly";

function renderPricing() {
  const current = getSubscription();

  ["free", "pro", "team"].forEach(id => {
    const plan = PLANS[id];
    const amount = document.querySelector(`[data-price="${id}"]`);
    const card = document.querySelector(`.price-card[data-plan="${id}"]`);
    const period = card.querySelector(".period");
    const note = card.querySelector(".yearly-note");

    if (id === "free") {
      amount.textContent = "Rp0";
    } else if (billing === "yearly") {
      amount.textContent = formatRupiah(plan.yearly);
      period.textContent = "/tahun";
      if (note) note.textContent = `≈ ${formatRupiah(plan.yearly / 12)}/bulan · hemat ${formatRupiah(plan.monthly * 12 - plan.yearly)}`;
    } else {
      amount.textContent = formatRupiah(plan.monthly);
      period.textContent = "/bulan";
      if (note) note.textContent = "";
    }

    const cta = card.querySelector(".plan-cta");
    card.classList.toggle("current", current.plan === id);

    if (current.plan === id) {
      cta.textContent = "Paket Saat Ini";
      cta.classList.add("disabled");
      cta.setAttribute("aria-disabled", "true");
      if (cta.tagName === "A") cta.removeAttribute("href");
    } else if (id === "free") {
      cta.textContent = "Kembali ke Gratis";
      cta.classList.remove("disabled");
      cta.removeAttribute("aria-disabled");
    } else {
      const lynkUrl = getLynkUrl(id, billing);
      cta.classList.remove("disabled");
      cta.removeAttribute("aria-disabled");

      if (lynkUrl) {
        cta.textContent = id === "pro" ? "Upgrade ke Pro" : "Pilih Tim";
        if (cta.tagName === "A") {
          cta.setAttribute("href", lynkUrl);
          cta.setAttribute("target", "_blank");
          cta.setAttribute("rel", "noopener");
        } else {
          cta.dataset.href = lynkUrl;
        }
      } else {
        cta.textContent = "Segera hadir";
        cta.classList.add("disabled");
        cta.setAttribute("aria-disabled", "true");
        if (cta.tagName === "A") {
          cta.removeAttribute("href");
          cta.removeAttribute("target");
          cta.removeAttribute("rel");
        }
      }
    }
  });

  const box = document.getElementById("subscriptionBox");
  if (current.plan !== "free") {
    box.hidden = false;
    box.innerHTML = `
      <strong>Paket aktif: ${PLANS[current.plan].name} (${current.billing === "yearly" ? "tahunan" : "bulanan"})</strong>
      <span>Order ${escapeHTML(current.orderId || "-")} · aktif sampai ${new Date(current.expiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}, tidak diperpanjang otomatis</span>
    `;
  } else {
    box.hidden = true;
  }

  const badge = document.getElementById("planBadge");
  badge.textContent = PLANS[current.plan].name;
  badge.className = "plan-badge " + current.plan;

  const plan = getCurrentPlan();
  limitNote.textContent = plan.fileLimit === Infinity
    ? `Paket ${plan.name}: file tanpa batas per pemindaian. File diproses lokal di browser kamu.`
    : `Paket ${plan.name}: hingga ${plan.fileLimit} file per pemindaian. File diproses lokal di browser kamu.`;

  document.body.classList.toggle("is-pro", current.plan !== "free");
}

document.querySelectorAll(".billing-option").forEach(button => {
  button.addEventListener("click", () => {
    billing = button.dataset.billing;
    document.querySelectorAll(".billing-option").forEach(other => {
      other.classList.toggle("active", other === button);
    });
    renderPricing();
  });
});

document.querySelector('.plan-cta[data-plan="free"]').addEventListener("click", async () => {
  if (!isPaidPlan()) return;
  if (!(await confirmDialog("Kembali ke paket Gratis? Fitur Pro akan terkunci.", "Ya, kembali ke Gratis"))) return;
  cancelSubscription();
  renderPricing();
  loadScanHistory();
  showToast("Sekarang kamu memakai paket Gratis.");
});

// Login/akun berubah: paket dari Supabase disinkronkan ke localStorage.
window.addEventListener("dedupeguard:subscription", () => {
  renderPricing();
  loadScanHistory();
});

// Welcome message after returning from checkout
(function handleCheckoutReturn() {
  const params = new URLSearchParams(location.search);
  if (params.get("upgraded")) {
    const plan = PLANS[params.get("upgraded")];
    if (plan) showToast(`Selamat datang di ${plan.name}! Semua fiturnya sudah terbuka.`, "success");
    history.replaceState(null, "", location.pathname + location.hash);
  }
})();

// ---------- AI ASSISTANT ----------

const OLLAMA_URL = "http://localhost:11434";
const OLLAMA_MODEL = "llama3.2:1b";

const askAIButton = document.getElementById("askAIButton");
const aiQuestion = document.getElementById("aiQuestion");
const aiResponse = document.getElementById("aiResponse");
const aiStatusDot = document.getElementById("aiStatusDot");
const aiStatusText = document.getElementById("aiStatusText");

let ollamaOnline = false;

async function checkOllama() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const response = await fetch(`${OLLAMA_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    ollamaOnline = response.ok;
  } catch (error) {
    ollamaOnline = false;
  }

  aiStatusDot.className = "dot " + (ollamaOnline ? "online" : "offline");
  aiStatusText.textContent = ollamaOnline
    ? `Ollama terhubung (${OLLAMA_MODEL})`
    : "Ollama offline, memakai rekomendasi bawaan";
}

function buildScanSummary() {
  if (!scanResults.length) return "Belum ada pemindaian.";
  const { duplicateFiles, savedSpace } = getStats(scanResults);
  return [
    "Scan Results:",
    `Total files: ${scanResults.length}`,
    `Duplicate files: ${duplicateFiles.length}`,
    `Original files: ${scanResults.length - duplicateFiles.length}`,
    `Potential storage savings: ${formatSize(savedSpace)}`,
    "",
    "Duplicate file details:",
    ...duplicateFiles.slice(0, 40).map(file =>
      `- ${file.name}, Size: ${formatSize(file.size)}, Original: ${file.original}`)
  ].join("\n");
}

function localRecommendation(question) {
  const q = question.toLowerCase();
  const { duplicateFiles, savedSpace } = getStats(scanResults);

  if (!scanResults.length) {
    return "Kamu belum memindai file. Pilih file di bagian Pemindai, klik Pindai File, lalu tanya lagi untuk mendapat rekomendasi berdasarkan hasilnya.";
  }

  if (/prevent|avoid|future|cegah/.test(q)) {
    return [
      "Tips mencegah file duplikat:",
      "• Pakai satu folder utama per proyek dan jangan simpan unduhan di banyak tempat.",
      "• Ganti nama file, jangan unduh ulang atau menyalinnya.",
      "• Matikan opsi simpan otomatis di aplikasi chat dan email (misalnya auto-download WhatsApp).",
      "• Pindai dengan DedupeGuard secara rutin, misalnya sebulan sekali."
    ].join("\n");
  }

  if (!duplicateFiles.length) {
    return `Kabar baik: semua ${scanResults.length} file yang dipindai unik. Belum perlu bersih-bersih.`;
  }

  const biggest = [...duplicateFiles].sort((a, b) => b.size - a.size).slice(0, 5);
  return [
    `Ringkasan: ${duplicateFiles.length} duplikat dari ${scanResults.length} file. Menghapusnya mengosongkan sekitar ${formatSize(savedSpace)}.`,
    "",
    "Mulai dari duplikat yang paling besar:",
    ...biggest.map(file => `• ${file.name} (${formatSize(file.size)}), isinya sama dengan ${file.original}`),
    "",
    "Sebelum menghapus: simpan salinan yang ada di folder paling rapi, cadangkan file penting, dan cek ulang namanya. DedupeGuard tidak pernah menghapus file untukmu."
  ].join("\n");
}

async function askAI(question) {
  if (!question) {
    aiResponse.textContent = "Tulis pertanyaanmu dulu.";
    return;
  }

  askAIButton.disabled = true;
  askAIButton.textContent = "Berpikir...";
  aiResponse.textContent = "Menganalisis file kamu...";

  if (!ollamaOnline) await checkOllama();

  if (!ollamaOnline) {
    aiResponse.textContent = localRecommendation(question) +
      "\n\n(Rekomendasi bawaan. Jalankan `ollama run llama3.2:1b` untuk jawaban dari AI.)";
    askAIButton.disabled = false;
    askAIButton.textContent = "Tanya AI";
    return;
  }

  const context = isPaidPlan()
    ? buildScanSummary()
    : buildScanSummary().split("\n").slice(0, 6).join("\n") + "\n(Daftar file lengkap tersedia di paket Pro.)";

  try {
    const response = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt: [
          "You are DedupeGuard AI Assistant.",
          "Analyze the user's file scan results.",
          "Give short, practical recommendations for managing storage. Answer in Bahasa Indonesia.",
          "Never claim that files have been deleted.",
          "",
          context,
          "",
          `User question: ${question}`
        ].join("\n"),
        stream: false
      })
    });

    if (!response.ok) throw new Error("AI connection failed.");
    const data = await response.json();
    aiResponse.textContent = data.response || "AI tidak memberikan jawaban.";
  } catch (error) {
    ollamaOnline = false;
    aiResponse.textContent = localRecommendation(question) +
      "\n\n(Ollama tidak bisa dihubungi, jadi ini rekomendasi bawaan.)";
    checkOllama();
  } finally {
    askAIButton.disabled = false;
    askAIButton.textContent = "Tanya AI";
  }
}

askAIButton.addEventListener("click", () => askAI(aiQuestion.value.trim()));

aiQuestion.addEventListener("keydown", event => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    askAI(aiQuestion.value.trim());
  }
});

document.querySelectorAll(".chip[data-q]").forEach(chip => {
  chip.addEventListener("click", () => {
    aiQuestion.value = chip.dataset.q;
    askAI(chip.dataset.q);
  });
});

// ---------- INIT ----------

renderPricing();
loadScanHistory();
checkOllama();
