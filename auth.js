// DEDUPEGUARD - AUTH CLIENT (Supabase magic link)
// Memuat supabase-js v2 dari CDN, ambil config publik dari /api/config.
// Service role key tidak pernah ada di sisi browser.

(function () {
  const SUPABASE_SCRIPT_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js";
  const SUBSCRIPTION_KEY = "dedupeguard_subscription";
  const AUTH_EVENT = "dedupeguard:subscription";

  let initPromise = null;

  function loadSupabaseLib() {
    if (window.supabase && typeof window.supabase.createClient === "function") {
      return Promise.resolve(window.supabase);
    }
    return new Promise((resolve, reject) => {
      const existing = document.querySelector("script[data-dg-supabase]");
      if (existing) {
        existing.addEventListener("load", () => resolve(window.supabase));
        existing.addEventListener("error", () => reject(new Error("Gagal memuat supabase-js.")));
        return;
      }
      const script = document.createElement("script");
      script.src = SUPABASE_SCRIPT_URL;
      script.async = true;
      script.dataset.dgSupabase = "1";
      script.addEventListener("load", () => resolve(window.supabase));
      script.addEventListener("error", () => reject(new Error("Gagal memuat supabase-js.")));
      document.head.appendChild(script);
    });
  }

  async function createClient() {
    const response = await fetch("/api/config", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.supabaseUrl || !data.supabaseAnonKey) {
      throw new Error(data.error || "Login belum tersedia di server.");
    }
    const lib = await loadSupabaseLib();
    return lib.createClient(data.supabaseUrl, data.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }

  function ensureNavBox() {
    const header = document.querySelector("header.navbar");
    if (!header) return null;
    let box = header.querySelector(".auth-nav");
    if (box) return box;

    box = document.createElement("div");
    box.className = "auth-nav";
    box.id = "authNav";
    const right = header.querySelector(".nav-right");
    if (right) {
      right.insertBefore(box, right.querySelector(".nav-button") || null);
    } else {
      header.appendChild(box);
    }
    return box;
  }

  function renderNav(session) {
    const box = ensureNavBox();
    if (!box) return;
    box.innerHTML = "";

    if (session && session.user && session.user.email) {
      const email = document.createElement("span");
      email.className = "auth-email";
      email.textContent = session.user.email;
      email.title = session.user.email;

      const logout = document.createElement("button");
      logout.type = "button";
      logout.className = "auth-logout";
      logout.id = "logoutButton";
      logout.textContent = "Keluar";
      logout.addEventListener("click", () => {
        DedupeAuth.signOut();
      });

      box.appendChild(email);
      box.appendChild(logout);
    } else {
      const login = document.createElement("a");
      login.className = "auth-login";
      login.href = "login.html";
      login.textContent = "Masuk";
      box.appendChild(login);
    }
  }

  function setLocalSubscription(row) {
    try {
      if (row && row.expires_at && new Date(row.expires_at).getTime() > Date.now()) {
        localStorage.setItem(SUBSCRIPTION_KEY, JSON.stringify({
          plan: row.plan,
          billing: row.period,
          orderId: "AKUN-" + String(row.user_id || "").slice(0, 8).toUpperCase(),
          activatedAt: row.activated_at,
          expiresAt: row.expires_at,
          source: "supabase"
        }));
      } else {
        localStorage.removeItem(SUBSCRIPTION_KEY);
      }
    } catch (error) {
      // localStorage tidak tersedia: abaikan
    }
    window.dispatchEvent(new Event(AUTH_EVENT));
  }

  async function fetchSubscriptionRow(client, user) {
    if (!client || !user) return null;
    const { data, error } = await client
      .from("subscriptions")
      .select("user_id, plan, period, activated_at, expires_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) return null;
    return data || null;
  }

  async function syncSubscription(client, session) {
    if (!session || !session.user) return null;
    const row = await fetchSubscriptionRow(client, session.user);
    setLocalSubscription(row);
    return row;
  }

  async function init() {
    if (!initPromise) {
      initPromise = (async () => {
        const client = await createClient();
        const { data } = await client.auth.getSession();
        let session = data && data.session ? data.session : null;

        renderNav(session);
        if (session) await syncSubscription(client, session);

        client.auth.onAuthStateChange((event, nextSession) => {
          renderNav(nextSession);
          if (nextSession) {
            syncSubscription(client, nextSession);
          } else if (event === "SIGNED_OUT") {
            setLocalSubscription(null);
          }
        });

        return { client, session };
      })();
      initPromise.catch(() => {
        initPromise = null;
        renderNav(null);
      });
    }
    return initPromise;
  }

  const DedupeAuth = {
    init,

    async getSession() {
      const { client } = await init();
      const { data } = await client.auth.getSession();
      return data && data.session ? data.session : null;
    },

    async getAccessToken() {
      const session = await this.getSession();
      return session && session.access_token ? session.access_token : "";
    },

    async signInWithOtp(email) {
      const { client } = await init();
      const redirectTo = location.origin + location.pathname + location.search;
      return client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo }
      });
    },

    async signOut() {
      try {
        const { client } = await init();
        await client.auth.signOut();
      } catch (error) {
        // tetap bersihkan tampilan
      }
      setLocalSubscription(null);
      renderNav(null);
    },

    async getSubscriptionRow() {
      const { client, session } = await init();
      if (!session || !session.user) return null;
      return fetchSubscriptionRow(client, session.user);
    },

    async syncSubscription() {
      const { client, session } = await init();
      if (!session) return null;
      return syncSubscription(client, session);
    },

    async requireLogin(nextPage) {
      let session = null;
      try {
        session = await this.getSession();
      } catch (error) {
        session = null;
      }
      if (!session) {
        location.replace("login.html?next=" + encodeURIComponent(nextPage || location.pathname.replace(/^\//, "")));
        return null;
      }
      return session;
    },

    redirectToLogin(nextPage) {
      location.replace("login.html?next=" + encodeURIComponent(nextPage || location.pathname.replace(/^\//, "")));
    }
  };

  window.DedupeAuth = DedupeAuth;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { init().catch(() => {}); });
  } else {
    init().catch(() => {});
  }
})();
