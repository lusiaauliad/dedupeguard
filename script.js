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
      `${plan.name} plan allows ${plan.fileLimit} files per scan. ${overLimit} file(s) were not added. Upgrade to Pro for unlimited scans.`,
      "warning"
    );
  } else if (skipped > 0) {
    showToast(`${skipped} file(s) were already in the list and were skipped.`);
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
    `${selectedFiles.length} file(s) selected · ${formatSize(totalSize)}`;

  const preview = selectedFiles.slice(0, 50);
  selectedList.innerHTML = preview.map((file, index) => `
    <span class="file-chip" title="${escapeHTML(displayName(file))}">
      ${escapeHTML(file.name)}
      <button aria-label="Remove ${escapeHTML(file.name)}" data-index="${index}">×</button>
    </span>
  `).join("") + (selectedFiles.length > preview.length
    ? `<span class="file-chip more">+${selectedFiles.length - preview.length} more</span>`
    : "");

  scanStatus.textContent = `${selectedFiles.length} file(s) ready to scan.`;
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
    ? `<p class="empty-state">${selectedFiles.length} file(s) selected. Click <strong>Scan Files</strong> to start.</p>`
    : `<p class="empty-state">No files scanned yet.</p>`;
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
    showToast("Folder scanning is a Pro feature. Upgrade to unlock it.", "warning");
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
      "Your browser blocks secure hashing here. Open the page via Live Server (http://localhost) or HTTPS.";
    return;
  }

  isScanning = true;
  scanButton.disabled = true;
  scanButton.textContent = "Scanning...";
  progressWrap.hidden = false;
  setProgress(0, selectedFiles.length);
  fileList.innerHTML = `<p class="empty-state">Scanning files...</p>`;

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
        `Checking file ${i + 1} of ${selectedFiles.length}: ${file.name}`;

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
      console.warn("History could not be saved:", error);
    }

    const duplicates = scanResults.filter(file => file.duplicate).length;
    scanStatus.textContent = duplicates
      ? `Scan completed: ${duplicates} duplicate(s) found.`
      : "Scan completed: no duplicates found.";
  } catch (error) {
    console.error(error);
    scanStatus.textContent =
      "Unable to scan files. A file may be too large or unreadable. Please try again.";
  } finally {
    isScanning = false;
    scanButton.disabled = selectedFiles.length === 0;
    scanButton.textContent = "Scan Files";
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
    ? `${formatSize(savedSpace)} of ${formatSize(totalSize)} is duplicated and could be freed.`
    : "Run a scan to see how much space duplicates are wasting.";
}

function displayResults() {
  const { duplicateFiles, savedSpace } = getStats(scanResults);
  resultsTools.hidden = scanResults.length === 0;

  const visible = scanResults.filter(file => {
    if (activeFilter === "duplicate") return file.duplicate;
    if (activeFilter === "original") return !file.duplicate;
    return true;
  });

  const groupCount = new Set(duplicateFiles.map(file => file.hash)).size;

  const recommendation = duplicateFiles.length
    ? `We found ${duplicateFiles.length} duplicate file(s) in ${groupCount} group(s). Keep one copy from each group and remove the others to free ${formatSize(savedSpace)}. Review them before deleting.`
    : "No duplicate files found. Your selected files are unique.";

  fileList.innerHTML = `
    <div class="result-summary">
      <div>
        <strong>${scanResults.length}</strong>
        <span>Total files</span>
      </div>
      <div>
        <strong>${duplicateFiles.length}</strong>
        <span>Duplicates found</span>
      </div>
      <div>
        <strong>${formatSize(savedSpace)}</strong>
        <span>Potential space saved</span>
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
                ${file.duplicate ? ` · copy of <em>${escapeHTML(file.original)}</em>` : ""}
              </small>
            </div>
          </div>
          <span class="file-status ${file.duplicate ? "duplicate" : "original"}">
            ${file.duplicate ? "Duplicate" : "Original"}
          </span>
        </div>
      `).join("") : `<p class="empty-state">No files in this filter.</p>`}
    </div>

    <div class="recommendation">
      <strong>✦ Smart Recommendation</strong>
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
    showToast("CSV export is a Pro feature. Upgrade to unlock it.", "warning");
    document.getElementById("pricing").scrollIntoView({ behavior: "smooth" });
    return;
  }
  if (!scanResults.length) return;

  const rows = [["File", "Size (bytes)", "Size", "Status", "Original", "SHA-256"]];
  scanResults.forEach(file => {
    rows.push([
      file.name,
      file.size,
      formatSize(file.size),
      file.duplicate ? "Duplicate" : "Original",
      file.original || "",
      file.hash || "(unique size - not hashed)"
    ]);
  });

  const csv = rows.map(row => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dedupeguard-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Report downloaded.", "success");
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
      const limited = !isPaidPlan() && history.length > 5;
      if (!isPaidPlan()) history = history.slice(0, 5);

      if (history.length === 0) {
        historyList.innerHTML = '<p class="empty-state">No scan history yet.</p>';
        db.close();
        return;
      }

      historyList.innerHTML = history.map(item => `
        <div class="history-row">
          <div>
            <strong>File Scan #${item.id}</strong>
            <small>${new Date(item.date).toLocaleString()}</small>
            <small>${item.totalFiles} files checked</small>
          </div>
          <div class="history-right">
            <strong class="${item.duplicates ? "text-danger" : "text-success"}">${item.duplicates} duplicates</strong>
            <small>${formatSize(item.savedSpace)} potential savings</small>
          </div>
        </div>
      `).join("") + (limited
        ? `<p class="history-limit">Free plan shows the last 5 scans. <a href="#pricing">Upgrade</a> to see all history.</p>`
        : "");

      db.close();
    };

    request.onerror = () => {
      historyList.textContent = "Unable to load scan history.";
      db.close();
    };
  } catch (error) {
    console.error(error);
    historyList.innerHTML = '<p class="empty-state">Database unavailable in this browser.</p>';
  }
}

document.getElementById("clearHistory").addEventListener("click", async () => {
  if (!confirm("Are you sure you want to clear all scan history?")) return;

  try {
    const db = await openDatabase();
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).clear();
    transaction.oncomplete = () => {
      db.close();
      loadScanHistory();
      showToast("Scan history cleared.", "success");
    };
  } catch (error) {
    showToast("Unable to clear history.", "warning");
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
      period.textContent = "/year";
      if (note) note.textContent = `≈ ${formatRupiah(plan.yearly / 12)}/month · save ${formatRupiah(plan.monthly * 12 - plan.yearly)}`;
    } else {
      amount.textContent = formatRupiah(plan.monthly);
      period.textContent = "/month";
      if (note) note.textContent = "";
    }

    const cta = card.querySelector(".plan-cta");
    card.classList.toggle("current", current.plan === id);

    if (current.plan === id) {
      cta.textContent = "Current Plan";
      cta.classList.add("disabled");
      cta.setAttribute("aria-disabled", "true");
      if (cta.tagName === "A") cta.removeAttribute("href");
    } else if (id === "free") {
      cta.textContent = "Switch to Free";
      cta.classList.remove("disabled");
      cta.removeAttribute("aria-disabled");
    } else {
      cta.textContent = id === "pro" ? "Upgrade to Pro" : "Choose Team";
      cta.classList.remove("disabled");
      cta.removeAttribute("aria-disabled");
      cta.setAttribute("href", `checkout.html?plan=${id}&billing=${billing}`);
    }
  });

  const box = document.getElementById("subscriptionBox");
  if (current.plan !== "free") {
    box.hidden = false;
    box.innerHTML = `
      <strong>Active subscription: ${PLANS[current.plan].name} (${current.billing})</strong>
      <span>Order ${escapeHTML(current.orderId || "-")} · renews ${new Date(current.expiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</span>
    `;
  } else {
    box.hidden = true;
  }

  const badge = document.getElementById("planBadge");
  badge.textContent = PLANS[current.plan].name;
  badge.className = "plan-badge " + current.plan;

  const plan = getCurrentPlan();
  limitNote.textContent = plan.fileLimit === Infinity
    ? `${plan.name} plan: unlimited files per scan. Files are processed locally in your browser.`
    : `${plan.name} plan: up to ${plan.fileLimit} files per scan. Files are processed locally in your browser.`;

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

document.querySelector('.plan-cta[data-plan="free"]').addEventListener("click", () => {
  if (!isPaidPlan()) return;
  if (!confirm("Switch back to the Free plan? Pro features will be locked.")) return;
  cancelSubscription();
  renderPricing();
  loadScanHistory();
  showToast("You are now on the Free plan.");
});

// Welcome message after returning from checkout
(function handleCheckoutReturn() {
  const params = new URLSearchParams(location.search);
  if (params.get("upgraded")) {
    const plan = PLANS[params.get("upgraded")];
    if (plan) showToast(`Welcome to ${plan.name}! Your features are now unlocked.`, "success");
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
    ? `Ollama connected (${OLLAMA_MODEL})`
    : "Ollama offline — using built-in recommendations";
}

function buildScanSummary() {
  if (!scanResults.length) return "No scan has been performed yet.";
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
    return "You haven't scanned any files yet. Select some files in the Scanner section and click Scan Files, then ask again for recommendations based on your results.";
  }

  if (/prevent|avoid|future|cegah/.test(q)) {
    return [
      "Tips to prevent duplicate files:",
      "• Use one main folder per project and avoid saving downloads in several places.",
      "• Rename files instead of re-downloading or copying them.",
      "• Turn off automatic 'Save a copy' options in chat and email apps.",
      "• Run a DedupeGuard scan regularly, for example once a month."
    ].join("\n");
  }

  if (!duplicateFiles.length) {
    return `Good news: all ${scanResults.length} scanned files are unique. No cleanup needed right now.`;
  }

  const biggest = [...duplicateFiles].sort((a, b) => b.size - a.size).slice(0, 5);
  return [
    `Summary: ${duplicateFiles.length} duplicate(s) out of ${scanResults.length} files. Removing them frees about ${formatSize(savedSpace)}.`,
    "",
    "Start with the largest duplicates:",
    ...biggest.map(file => `• ${file.name} (${formatSize(file.size)}) — same content as ${file.original}`),
    "",
    "Before deleting: keep the copy in the most organized folder, back up important files, and double-check the names. DedupeGuard never deletes files for you."
  ].join("\n");
}

async function askAI(question) {
  if (!question) {
    aiResponse.textContent = "Please enter your question first.";
    return;
  }

  askAIButton.disabled = true;
  askAIButton.textContent = "Thinking...";
  aiResponse.textContent = "Analyzing your files...";

  if (!ollamaOnline) await checkOllama();

  if (!ollamaOnline) {
    aiResponse.textContent = localRecommendation(question) +
      "\n\n(Built-in recommendation. Start Ollama with `ollama run llama3.2:1b` for AI answers.)";
    askAIButton.disabled = false;
    askAIButton.textContent = "Ask AI";
    return;
  }

  const context = isPaidPlan()
    ? buildScanSummary()
    : buildScanSummary().split("\n").slice(0, 6).join("\n") + "\n(Detailed file list available on Pro.)";

  try {
    const response = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt: [
          "You are DedupeGuard AI Assistant.",
          "Analyze the user's file scan results.",
          "Give short, practical recommendations for managing storage.",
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
    aiResponse.textContent = data.response || "The AI returned an empty answer.";
  } catch (error) {
    ollamaOnline = false;
    aiResponse.textContent = localRecommendation(question) +
      "\n\n(Ollama could not be reached, so this is a built-in recommendation.)";
    checkOllama();
  } finally {
    askAIButton.disabled = false;
    askAIButton.textContent = "Ask AI";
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
