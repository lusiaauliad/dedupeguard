// DEDUPEGUARD - ADMIN LOGIN PAGE

(async function () {
  const form = document.getElementById("loginForm");
  const checking = document.getElementById("authChecking");
  const usernameInput = document.getElementById("adminUsername");
  const passwordInput = document.getElementById("adminPassword");
  const rememberInput = document.getElementById("rememberMe");
  const errorBox = document.getElementById("loginError");
  const loginButton = document.getElementById("loginButton");
  const toggleButton = document.getElementById("togglePassword");

  const next = "analytics.html";

  // Already logged in? Go straight to the dashboard
  if (await isAdminLoggedIn()) {
    location.replace(next);
    return;
  }

  checking.hidden = true;
  form.hidden = false;
  usernameInput.focus();

  if (new URLSearchParams(location.search).get("expired")) {
    showError("Sesi sudah berakhir. Silakan masuk lagi.");
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = !message;
    passwordInput.classList.toggle("invalid", Boolean(message));
    usernameInput.classList.toggle("invalid", Boolean(message));
  }

  toggleButton.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    toggleButton.textContent = show ? "Sembunyikan" : "Lihat";
    toggleButton.setAttribute("aria-label", show ? "Sembunyikan password" : "Tampilkan password");
  });

  passwordInput.addEventListener("input", () => showError(""));
  usernameInput.addEventListener("input", () => showError(""));

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
      showError("Isi username dan password terlebih dahulu.");
      (username ? passwordInput : usernameInput).focus();
      return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "Memeriksa...";
    showError("");

    const result = await adminLogin(username, password, rememberInput.checked);

    if (result.ok) {
      loginButton.textContent = "Berhasil, membuka dashboard...";
      location.replace(next);
      return;
    }

    showError(result.error);
    loginButton.disabled = false;
    loginButton.textContent = "Masuk";
    passwordInput.select();
  });
})();
