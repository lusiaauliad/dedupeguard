const fileInput = document.getElementById("fileInput");
const dropZone = document.getElementById("dropZone");
const scanButton = document.getElementById("scanButton");
const scanStatus = document.getElementById("scanStatus");
const fileList = document.getElementById("fileList");

const totalFilesElement = document.getElementById("totalFiles");
const duplicateCountElement = document.getElementById("duplicateCount");

let selectedFiles = [];
let scanResults = [];

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(2) + " KB";
  }
  if (bytes < 1024 * 1024 * 1024) {
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

function addFiles(files) {
  const newFiles = Array.from(files);

  selectedFiles = [...selectedFiles, ...newFiles];

  scanButton.disabled = selectedFiles.length === 0;

  scanStatus.textContent =
    selectedFiles.length + " file siap diperiksa.";

  fileList.innerHTML = `
    <p class="empty-state">
      ${selectedFiles.length} file telah dipilih. Klik Scan Files untuk memulai.
    </p>
  `;

  scanResults = [];
  duplicateCountElement.textContent = "0";
  totalFilesElement.textContent = "0";
}

fileInput.addEventListener("change", (event) => {
  addFiles(event.target.files);
  fileInput.value = "";
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragover");

  addFiles(event.dataTransfer.files);
});

async function createFileHash(file) {
  const buffer = await file.arrayBuffer();

  const hashBuffer = await crypto.subtle.digest(
    "SHA-256",
    buffer
  );

  const hashArray = Array.from(new Uint8Array(hashBuffer));

  return hashArray
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function scanFiles() {
  if (selectedFiles.length === 0) return;

  scanButton.disabled = true;
  scanStatus.textContent = "Scanning files...";

  fileList.innerHTML = "";

  const hashMap = new Map();
  scanResults = [];

  try {
    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];

      scanStatus.textContent =
        `Checking file ${i + 1} of ${selectedFiles.length}...`;

      const hash = await createFileHash(file);

      const duplicate = hashMap.has(hash);

      const result = {
        name: file.name,
        size: file.size,
        hash: hash,
        duplicate: duplicate,
        original: duplicate ? hashMap.get(hash) : null
      };

      if (!duplicate) {
        hashMap.set(hash, file.name);
      }

      scanResults.push(result);
    }

    displayResults();
    await saveScanHistory(scanResults);
await loadScanHistory();

    scanStatus.textContent = "Scan completed successfully!";

  } catch (error) {
    console.error(error);
    scanStatus.textContent =
      "Unable to scan files. Please try again.";
  }

  scanButton.disabled = false;
}

function displayResults() {
  const duplicateFiles = scanResults.filter(
    file => file.duplicate
  );

  const originalFiles = scanResults.filter(
    file => !file.duplicate
  );

  const savedSpace = duplicateFiles.reduce(
    (total, file) => total + file.size,
    0
  );

  totalFilesElement.textContent = scanResults.length;
  duplicateCountElement.textContent = duplicateFiles.length;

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
      ${scanResults.map(file => `
        <div class="file-row">
          <div class="file-info">
            <span class="file-symbol">▤</span>
            <div>
              <strong>${escapeHTML(file.name)}</strong>
              <small>${formatSize(file.size)}</small>
            </div>
          </div>

          <span class="file-status ${
            file.duplicate ? "duplicate" : "original"
          }">
            ${file.duplicate ? "Duplicate" : "Original"}
          </span>
        </div>
      `).join("")}
    </div>
  `;

  const recommendation = duplicateFiles.length
    ? `We found ${duplicateFiles.length} duplicate file(s). Review them before saving to your storage.`
    : "No duplicate files found. Your selected files are unique.";

  fileList.innerHTML += `
    <div class="recommendation">
      <strong>✦ Smart Recommendation</strong>
      <p>${recommendation}</p>
    </div>
  `;
}

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[character];
  });
}

scanButton.addEventListener("click", scanFiles);
// LOCAL SCAN HISTORY USING INDEXEDDB

const DB_NAME = "DedupeGuardDB";
const STORE_NAME = "scanHistory";

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: "id",
          autoIncrement: true
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveScanHistory(results) {
  const db = await openDatabase();

  const transaction = db.transaction(STORE_NAME, "readwrite");

  const duplicateCount = results.filter(
    file => file.duplicate
  ).length;

  const savedSpace = results
    .filter(file => file.duplicate)
    .reduce((total, file) => total + file.size, 0);

  transaction.objectStore(STORE_NAME).add({
    date: new Date().toISOString(),
    totalFiles: results.length,
    duplicates: duplicateCount,
    savedSpace: savedSpace
  });

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function loadScanHistory() {
  const historyList = document.getElementById("historyList");

  try {
    const db = await openDatabase();

    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => {
      const history = request.result.reverse();

      if (history.length === 0) {
        historyList.innerHTML =
          '<p class="empty-state">No scan history yet.</p>';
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

          <div>
            <strong>${item.duplicates} duplicates</strong>
            <small>${formatSize(item.savedSpace)} potential savings</small>
          </div>
        </div>
      `).join("");

      db.close();
    };

    request.onerror = () => {
      historyList.textContent = "Unable to load scan history.";
      db.close();
    };

  } catch (error) {
    console.error(error);
    historyList.textContent = "Database unavailable.";
  }
}

document.getElementById("clearHistory").addEventListener("click", async () => {
  if (!confirm("Are you sure you want to clear all scan history?")) {
    return;
  }

  const db = await openDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");

  transaction.objectStore(STORE_NAME).clear();

  transaction.oncomplete = () => {
    db.close();
    loadScanHistory();
  };
});

loadScanHistory();
// DEDUPEGUARD LOCAL AI ASSISTANT

const askAIButton = document.getElementById("askAIButton");
const aiQuestion = document.getElementById("aiQuestion");
const aiResponse = document.getElementById("aiResponse");

askAIButton.addEventListener("click", async () => {
  const question = aiQuestion.value.trim();

  if (!question) {
    aiResponse.textContent = "Please enter your question first.";
    return;
  }

  const duplicateFiles = scanResults.filter(file => file.duplicate);
  const savedSpace = duplicateFiles.reduce(
    (total, file) => total + file.size, 0
  );

  const scanSummary = scanResults.length > 0
    ? `
      Scan Results:
      Total files: ${scanResults.length}
      Duplicate files: ${duplicateFiles.length}
      Original files: ${scanResults.length - duplicateFiles.length}
      Potential storage savings: ${formatSize(savedSpace)}

      Duplicate file details:
      ${duplicateFiles.map(file =>
        `- ${file.name}, Size: ${formatSize(file.size)}, Original: ${file.original}`
      ).join("\n")}
    `
    : "No scan has been performed yet.";

  askAIButton.disabled = true;
  askAIButton.textContent = "Thinking...";
  aiResponse.textContent = "AI is analyzing your files...";

  try {
    const response = await fetch("http://localhost:11434/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "llama3.2:1b",
        prompt: `
          You are DedupeGuard AI Assistant.
          Analyze the user's file scan results.
          Give practical recommendations for managing storage.
          Never claim that files have been deleted.

          ${scanSummary}

          User question: ${question}
        `,
        stream: false
      })
    });

    if (!response.ok) {
      throw new Error("AI connection failed.");
    }

    const data = await response.json();
    aiResponse.textContent = data.response;

  } catch (error) {
    aiResponse.textContent =
      "Unable to connect to Ollama. Make sure Ollama is running.";
  }

  askAIButton.disabled = false;
  askAIButton.textContent = "Ask AI";
});