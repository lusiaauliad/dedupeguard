// DEDUPEGUARD - HALAMAN MASUK (MAGIC LINK SUPABASE)

const $ = selector => document.querySelector(selector);

const form = $("#loginForm");
const emailInput = $("#loginEmail");
const message = $("#loginMessage");
const button = $("#loginButton");

const params = new URLSearchParams(location.search);
const nextParam = params.get("next") || "";
const nextPage = /^[a-zA-Z0-9_-]+\.html$/.test(nextParam) ? nextParam : "index.html";

function showMessage(text, isError) {
  message.textContent = text;
  message.style.color = isError ? "" : "var(--primary)";
}

function goNext() {
  location.replace(nextPage);
}

(async function checkExistingSession() {
  try {
    const session = await DedupeAuth.getSession();
    if (session) goNext();
  } catch (error) {
    showMessage(error.message || "Login belum tersedia di server.", true);
  }
})();

form.addEventListener("submit", async event => {
  event.preventDefault();
  const email = emailInput.value.trim();
  showMessage("", true);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showMessage("Masukkan alamat email yang valid.", true);
    emailInput.focus();
    return;
  }

  button.disabled = true;
  button.textContent = "Mengirim tautan...";

  try {
    const { error } = await DedupeAuth.signInWithOtp(email);
    if (error) {
      showMessage(error.message || "Gagal mengirim tautan masuk.", true);
      return;
    }
    showMessage("Tautan masuk sudah dikirim. Cek email kamu, lalu klik tautannya.", false);
  } catch (error) {
    showMessage(error.message || "Tidak bisa menghubungi server. Coba lagi.", true);
  } finally {
    button.disabled = false;
    button.textContent = "Kirim Tautan Masuk";
  }
});
