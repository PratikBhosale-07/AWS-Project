//const API_BASE = "http://localhost:5000";
const API_BASE = "http://47.130.152.187:3000/api";
// ================= MESSAGE =================
function showMessage(msg, type = "error") {
  const el = document.getElementById("authMessage");
  if (!el) return;

  el.textContent = msg;
  el.dataset.type = type;
}

// ================= SIGNUP =================
const signupForm = document.getElementById("signupForm");

if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;

    try {
      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();

      if (!data.ok) return showMessage(data.message);

      showMessage("Account created 🎉", "success");

      setTimeout(() => {
        window.location.href = "/login.html";
      }, 1200);
    } catch (err) {
      console.error(err);
      showMessage("Server error");
    }
  });
}

// ================= LOGIN =================
const loginForm = document.getElementById("loginForm");

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!data.ok) return showMessage(data.message);

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      showMessage("Login success 🚀", "success");

      setTimeout(() => {
        window.location.href = "/index.html";
      }, 1000);
    } catch (err) {
      console.error(err);
      showMessage("Server error");
    }
  });
}
