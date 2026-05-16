// ============================
// CONFIG
// ============================
//const API_BASE = "http://localhost:5000/api";
const API_BASE = "http://47.130.152.187:3000/api";

// ================= AUTH =================
const token = localStorage.getItem("token");

let user = null;
try {
  const userData = localStorage.getItem("user");
  user = userData ? JSON.parse(userData) : null;
} catch (e) {
  console.error("User parse error:", e);
}

if (!token) {
  window.location.href = "/login.html";
}

const userEl = document.getElementById("authUserName");
if (user && userEl) {
  userEl.textContent = user.name;
}

// ================= LOGOUT =================
document.getElementById("navLogoutBtn")?.addEventListener("click", () => {
  localStorage.clear();
  window.location.href = "/login.html";
});

// ================= CHAT =================
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessages = document.getElementById("chatMessages");

// ================= IMAGE =================
const uploadTrigger = document.getElementById("uploadTrigger");
const imageInput = document.getElementById("imageInput");

// ================= VOICE + AVATAR DOM =================
const micBtn = document.getElementById("micBtn");
const muteBtn = document.getElementById("muteBtn");
const voiceStatusEl = document.getElementById("voiceStatus");
const mouthEl = document.getElementById("mouth");
const thinkingOverlay = document.getElementById("thinkingOverlay");

const MOUTH_FRAMES = {
  A: "avatar-images/mouths/A.png",
  B: "avatar-images/mouths/B.png",
  C: "avatar-images/mouths/C.png",
  D: "avatar-images/mouths/D.png",
  E: "avatar-images/mouths/E.png",
  F: "avatar-images/mouths/F.png",
  G: "avatar-images/mouths/G.png",
  H: "avatar-images/mouths/H.png"
};

let isMuted = false;
let isListening = false;
let recognition = null;
let mouthIdleTimer = null;
let sttFinalText = "";

let isAiSpeaking = false;
let isAiTyping = false;
let liveInterimText = "";
let currentSelectedProduct = null;

function setVoiceStatus(text) {
  if (voiceStatusEl) voiceStatusEl.textContent = text;
}

function setThinking(show) {
  if (!thinkingOverlay) return;
  thinkingOverlay.style.display = show ? "block" : "none";
}

function setMouth(frame) {
  if (!mouthEl) return;
  const src = MOUTH_FRAMES[frame] || MOUTH_FRAMES.A;
  mouthEl.src = src;
}

function charToMouthFrame(ch) {
  const c = (ch || "").toLowerCase();
  if ("ae".indexOf(c) !== -1) return "D";
  if ("iou".indexOf(c) !== -1) return "E";
  if ("bmp".indexOf(c) !== -1) return "A";
  if ("fv".indexOf(c) !== -1) return "F";
  if ("lr".indexOf(c) !== -1) return "C";
  if ("sztdkg".indexOf(c) !== -1) return "B";
  if ("yw".indexOf(c) !== -1) return "G";
  if (c.trim() === "") return "A";
  return "H";
}

function clearMouthIdleTimer() {
  if (mouthIdleTimer) {
    clearInterval(mouthIdleTimer);
    mouthIdleTimer = null;
  }
}

function startMouthIdleMotion() {
  clearMouthIdleTimer();
  mouthIdleTimer = setInterval(function () {
    const pool = ["A", "B", "C"];
    setMouth(pool[Math.floor(Math.random() * pool.length)]);
  }, 120);
}

function stopMouthMotion() {
  clearMouthIdleTimer();
  setMouth("A");
}

function speakAvatar(text) {
  return new Promise(function (resolve) {
    if (!text || isMuted || !("speechSynthesis" in window)) {
      stopMouthMotion();
      resolve();
      return;
    }

    if (isListening && recognition) {
      try { recognition.stop(); } catch (e) {}
    }

    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-IN";
    utter.rate = 1.0;
    utter.pitch = 1.0;
    utter.volume = 1.0;

    utter.onstart = function () {
      isAiSpeaking = true;
      setVoiceStatus("Avatar speaking...");
      startMouthIdleMotion();
    };

    utter.onboundary = function (event) {
      if (typeof event.charIndex !== "number") return;
      const ch = text[event.charIndex] || " ";
      setMouth(charToMouthFrame(ch));
    };

    utter.onend = function () {
      isAiSpeaking = false;
      setVoiceStatus(isListening ? "Listening..." : "Mic idle");
      stopMouthMotion();
      resolve();
    };

    utter.onerror = function () {
      isAiSpeaking = false;
      setVoiceStatus(isListening ? "Listening..." : "Mic idle");
      stopMouthMotion();
      resolve();
    };

    window.speechSynthesis.speak(utter);
  });
}

// ================= STT (BROWSER) =================
function initSTT() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SR) {
    setVoiceStatus("Speech recognition not supported");
    if (micBtn) micBtn.disabled = true;
    return;
  }

  recognition = new SR();
  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = function () {
    isListening = true;
    sttFinalText = "";
    if (micBtn) micBtn.textContent = "Stop Mic";
    setVoiceStatus("Listening...");
  };

  recognition.onresult = function (event) {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const phrase = event.results[i][0].transcript || "";
      if (event.results[i].isFinal) {
        sttFinalText += phrase + " ";
      } else {
        interim += phrase;
      }
    }
  
    liveInterimText = (sttFinalText + interim).trim();
    if (chatInput) chatInput.value = liveInterimText;
  
    if (liveInterimText) {
      setVoiceStatus("Listening: " + liveInterimText);
    } else {
      setVoiceStatus("Listening...");
    }
  };

  recognition.onend = function () {
    isListening = false;
    if (micBtn) micBtn.textContent = "Start Mic";
  
    const finalText = (sttFinalText || "").trim();
    const fallbackText = (chatInput?.value || "").trim();
    const toSend = finalText || fallbackText;
  
    if (toSend && chatForm) {
      chatInput.value = toSend;
      setVoiceStatus("Sending: " + toSend);
  
      if (typeof chatForm.requestSubmit === "function") {
        chatForm.requestSubmit();
      } else {
        chatForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      }
    } else {
      setVoiceStatus("Mic idle");
    }
  
    sttFinalText = "";
    liveInterimText = "";
  };

  recognition.onerror = function (event) {
    isListening = false;
    if (micBtn) micBtn.textContent = "Start Mic";
    setVoiceStatus("Mic error: " + (event.error || "unknown"));
  };

  recognition.onnomatch = function () {
    setVoiceStatus("Could not understand, try again");
  };
}

function wireVoiceControls() {
  if (micBtn) {
    micBtn.addEventListener("click", function () {
      if (!recognition) return;
      if (isListening) recognition.stop();
      else recognition.start();
    });
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", function () {
      isMuted = !isMuted;

      if (isMuted) {
        window.speechSynthesis.cancel();
        stopMouthMotion();
        muteBtn.textContent = "Muted";
        setVoiceStatus(isListening ? "Listening..." : "Muted");
      } else {
        muteBtn.textContent = "Unmuted";
        setVoiceStatus(isListening ? "Listening..." : "Mic idle");
      }
    });
  }
}

initSTT();
wireVoiceControls();
setThinking(false);

// ================= MESSAGE =================
function addMessage(text, type = "user") {
  const div = document.createElement("div");
  div.className = `msg msg-${type}`;
  div.innerText = text;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return div;
}

// ================= TYPING =================
function typeMessage(text, element) {
  return new Promise(function (resolve) {
    let i = 0;
    element.innerText = "";

    const interval = setInterval(() => {
      element.innerText += text[i];
      i++;
      if (i >= text.length) {
        clearInterval(interval);
        resolve();
      }
    }, 15);
  });
}

// ================= LOADING =================
function showLoading() {
  const div = document.createElement("div");
  div.className = "msg msg-avatar typing-msg";

  div.innerHTML = `
    <div class="typing">
      <span></span><span></span><span></span>
    </div>
  `;

  chatMessages.appendChild(div);
  return div;
}

// ================= BASE64 =================
function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
  });
}

// ================= PRODUCT CARD =================
function createProductCard(p) {
  const card = document.createElement("div");
  card.className = "product-tile";

  card.innerHTML = `
    <img class="product-thumb" src="${p.thumbnail || ''}" />
    <div class="product-body">
      <div class="product-title">${p.title}</div>
      <div class="product-meta">${p.price || ''}</div>
    </div>
  `;

  card.addEventListener("click", async () => {

    // CLOSE MODAL
    const modal = document.querySelector(".modal-overlay");
    if (modal) modal.remove();

    addMessage(`Searching for ${p.title}...`, "avatar");

    const load = showLoading();
    setThinking(true);

    try {
      currentSelectedProduct = {
        product_id: p.product_id || null,
        title: p.title || "",
        price: p.price || ""
      };

      const res = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `price of ${p.title}`,
          selectedProduct: currentSelectedProduct
        })
      });

      const data = await res.json();
      load.remove();

      renderProductsAndStores(data);
      setThinking(false);
//-------------------------------------------------------------------------
      const replyText = data.chat_text || "Here are store options";
      const msgEl = addMessage("", "avatar");
      typeMessage(replyText, msgEl);
      await speakAvatar(replyText);

    } catch (err) {
      load.remove();
      setThinking(false);
      addMessage("Failed to load product", "avatar");
    }
  });

  return card;
}

// ================= MODAL =================
function openProductModal(products) {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";

  const modal = document.createElement("div");
  modal.className = "modal";

  modal.innerHTML = `
    <div class="modal-header">
      <h2>All Products</h2>
      <span class="close-btn">✖</span>
    </div>
    <div class="modal-content product-grid"></div>
  `;

  const content = modal.querySelector(".modal-content");

  products.forEach(p => {
    content.appendChild(createProductCard(p));
  });

  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  modal.querySelector(".close-btn").addEventListener("click", () => {
    overlay.remove();
  });
}

// ================= RENDER =================
function renderProductsAndStores(data) {

  console.log("FRONTEND DATA:", data);

  const payload = data.data_payload || {};

  // ============================
  // 🔥 PRIORITY: SHOW STORES FIRST
  // ============================
  if (payload.stores && payload.stores.stores?.length) {

    const s = payload.stores;

    const div = document.createElement("div");
    div.className = "result-card";

    div.innerHTML = `
      <h3>${s.product_name}</h3>

      <img src="${s.product_image || ''}" 
           style="width:120px;border-radius:10px;margin:10px 0;" />

      <p style="opacity:0.7">${s.description || ''}</p>

      <h4 style="margin-top:10px;">Available at:</h4>

      ${s.stores.map(o => `
        <div class="store-offer-row">
          <span><strong>${o.store}</strong></span>
          <span>₹${o.price}</span>
          <a href="${o.link}" target="_blank">
            <button class="buy-btn">Buy</button>
          </a>
        </div>
      `).join("")}
    `;

    chatMessages.appendChild(div);
    return; // 🚨 STOP HERE (IMPORTANT)
  }

  // ============================
  // PRODUCTS (ONLY IF NO STORES)
  // ============================
  if (payload.products?.length) {
    const products = payload.products;
    const visible = products.slice(0, 6);

    const container = document.createElement("div");
    container.className = "product-grid";

    visible.forEach(p => {
      container.appendChild(createProductCard(p));
    });

    chatMessages.appendChild(container);

    if (products.length > 6) {
      const btn = document.createElement("button");
      btn.className = "show-more-btn";
      btn.innerText = "Show More";
      btn.onclick = () => openProductModal(products);
      chatMessages.appendChild(btn);
    }
  }
}

// ================= CHAT =================
chatForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const text = chatInput.value.trim();
  if (!text) return;

  window.speechSynthesis.cancel();
  stopMouthMotion();

  addMessage(text, "user");
  chatInput.value = "";

  const loading = showLoading();
  setThinking(true);

  try {
    const res = await fetch(API_BASE + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: text,
        selectedProduct: currentSelectedProduct
      })
    });

    const data = await res.json();
    loading.remove();
    setThinking(false);

    const replyText = data.chat_text || "No response";
    const msgEl = addMessage("", "avatar");
    typeMessage(replyText, msgEl);

    renderProductsAndStores(data);
    await speakAvatar(replyText);

  } catch (err) {
    loading.remove();
    setThinking(false);
    addMessage("Server error", "avatar");
  }
});
//------------------------------------
imageInput?.addEventListener("change", async () => {
  const file = imageInput.files[0];
  if (!file) return;

  window.speechSynthesis.cancel();
  stopMouthMotion();

  addMessage("Processing image...", "user");
  const loading = showLoading();
  setThinking(true);

  try {
    const base64 = await toBase64(file);

    const res = await fetch(API_BASE + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64 })
    });

    const data = await res.json();
    loading.remove();
    setThinking(false);

    const replyText = data.chat_text || "No response";
    const msgEl = addMessage("", "avatar");
    typeMessage(replyText, msgEl);

    renderProductsAndStores(data);
    await speakAvatar(replyText);

  } catch (err) {
    loading.remove();
    setThinking(false);
    addMessage("Image processing failed", "avatar");
  }
});

// ================= IMAGE =================
uploadTrigger?.addEventListener("click", () => imageInput.click());