// ============================
// AI CONTROLLER (FINAL FIXED)
// ============================

const kimi = require("../services/kimi");
const qwen = require("../services/qwen");
const scraper = require("../services/scraper");

const {
  getUserMemory,
  addToMemory,
  setSelectedProduct,
  getSelectedProduct
} = require("../utils/memoryStore");

const {
  buildIntentPrompt
} = require("../utils/promptBuilder");

// ============================
// RULE PARSER
// ============================
function parseRules(rulesArray = []) {
  if (!Array.isArray(rulesArray)) return [];

  return rulesArray.map(rule => {
    try {
      const match = rule.match(/\{(\d+),?\s*(.*?)?\}/);

      return {
        type: parseInt(match?.[1]) || 0,
        data: match?.[2]
          ? match[2].split(",").map(x => x.trim())
          : []
      };
    } catch {
      return { type: 0, data: [] };
    }
  });
}

function parsePriceValue(value) {
  if (value === null || value === undefined) return NaN;
  const cleaned = String(value).replace(/[^\d.]/g, "");
  if (!cleaned) return NaN;
  return Number(cleaned);
}

function extractPriceConstraint(text = "") {
  const lower = text.toLowerCase();

  const maxMatch = lower.match(/(?:under|below|less than|max(?:imum)?|upto|up to)\s*₹?\s*(\d+[\d,]*)/i);
  if (maxMatch?.[1]) {
    return { type: "max", amount: Number(maxMatch[1].replace(/,/g, "")) };
  }

  const minMatch = lower.match(/(?:above|over|more than|min(?:imum)?|at least)\s*₹?\s*(\d+[\d,]*)/i);
  if (minMatch?.[1]) {
    return { type: "min", amount: Number(minMatch[1].replace(/,/g, "")) };
  }

  return null;
}

function extractQueryFromText(text = "", fallback = "") {
  const cleaned = text
    .toLowerCase()
    .replace(/₹/g, " ")
    .replace(/\d+[\d,]*/g, " ")
    .replace(/\b(i|want|wnat|need|looking|look|show|me|some|other|options?|option|find|for|with|than|this|that|current|selected|product|products|price|prices|cheaper|costlier|costly|expensive|affordable|budget|under|below|less|more|over|above|same|matching|pull|great|best|top|please)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned || fallback || "";
}

function shouldForceProductSearch(text = "") {
  const lower = text.toLowerCase().trim();
  if (!lower) return false;

  // Avoid forcing search for obvious casual greetings.
  if (/^(hi|hello|hey|thanks|thank you|ok|okay|bye)$/i.test(lower)) {
    return false;
  }

  return /(want|wnat|need|show|find|looking|search|buy|price|under|below|above|over|cheaper|costlier|costly|expensive|affordable|best|top|options?)/i.test(lower);
}

async function tryHandleDirectPriceIntent({ text, selected }) {
  const lower = (text || "").toLowerCase();
  const asksCheaper = /(cheaper|lower|less expensive|budget|affordable|inexpensive|low cost)/i.test(lower);
  const asksCostlier = /(costly|costlier|higher|expensive|premium|pricier|high end)/i.test(lower);
  const refersCurrent = /(this|that|current|selected|same)/i.test(lower);
  const explicitConstraint = extractPriceConstraint(text);

  if (!asksCheaper && !asksCostlier && !explicitConstraint) {
    return null;
  }

  let query = "";
  if (selected?.title && (refersCurrent || asksCheaper || asksCostlier)) {
    query = selected.title;
  } else {
    query = extractQueryFromText(text, selected?.title || "");
  }

  if (!query) return null;

  let constraint = explicitConstraint;
  if (!constraint && selected?.price) {
    const selectedPrice = parsePriceValue(selected.price);
    if (!Number.isNaN(selectedPrice)) {
      if (asksCheaper) constraint = { type: "max", amount: selectedPrice };
      if (asksCostlier) constraint = { type: "min", amount: selectedPrice };
    }
  }

  let products = await scraper.getProducts(query);
  if (!Array.isArray(products) || !products.length) {
    return null;
  }

  if (constraint && Number.isFinite(constraint.amount)) {
    products = products.filter((p) => {
      const value = parsePriceValue(p.price);
      if (Number.isNaN(value)) return false;
      return constraint.type === "max"
        ? value <= constraint.amount
        : value >= constraint.amount;
    });
  }

  if (!products.length) {
    return {
      chat_text: "I could not find matching products for that price range. Try increasing the budget slightly.",
      data_payload: { products: [], stores: null }
    };
  }

  const limitText = constraint
    ? constraint.type === "max"
      ? `under Rs ${constraint.amount}`
      : `above Rs ${constraint.amount}`
    : "for your request";

  return {
    chat_text: `Here are options ${limitText}.`,
    data_payload: { products, stores: null }
  };
}

// ============================
// MAIN HANDLER
// ============================
async function handleChat(req, res) {
  const { text, image, selectedProduct } = req.body;

  const userId = req.user?.id || "guest";

  try {

    // ============================
    // IMAGE FLOW
    // ============================
    if (image) {
      let productName = "product";

      try {
        productName = await qwen.detectProduct(image);
      } catch {}

      const products = await scraper.getProducts(productName);

      const reply = `Showing results for ${productName}`;

      addToMemory(userId, "user", "[image]");
      addToMemory(userId, "assistant", reply);

      return res.json({
        chat_text: reply,
        data_payload: {
          products,
          stores: null
        }
      });
    }

    // ============================
    // TEXT FLOW
    // ============================
    if (!text) {
      return res.status(400).json({
        ok: false,
        message: "Text or image required"
      });
    }

    if (selectedProduct && typeof selectedProduct === "object") {
      setSelectedProduct(userId, {
        product_id: selectedProduct.product_id || null,
        title: selectedProduct.title || "",
        price: selectedProduct.price || ""
      });
    }

    const memory = getUserMemory(userId);
    addToMemory(userId, "user", text);

    const selected = getSelectedProduct(userId);
    const directPriceResult = await tryHandleDirectPriceIntent({ text, selected });
    if (directPriceResult) {
      addToMemory(userId, "assistant", directPriceResult.chat_text);
      return res.json(directPriceResult);
    }

    const contextualMemory = selected?.title
      ? [
          {
            role: "system",
            content: `Current selected product context: title=${selected.title}, price=${selected.price || "unknown"}, product_id=${selected.product_id || "unknown"}`
          },
          ...memory
        ]
      : memory;

    const prompt = buildIntentPrompt(text, contextualMemory);
    const aiResult = await kimi.runPrompt(prompt);

    if (!aiResult || typeof aiResult !== "object") {
      return res.status(500).json({
        ok: false,
        message: "Invalid AI response"
      });
    }

    console.log("AI RESULT:", aiResult);

    // ============================
    // CHAT MODE
    // ============================
    if (aiResult.intent === "chat") {
      const fallbackQuery = extractQueryFromText(text);

      if (shouldForceProductSearch(text) && fallbackQuery) {
        const fallbackProducts = await scraper.getProducts(fallbackQuery);

        if (Array.isArray(fallbackProducts) && fallbackProducts.length) {
          const fallbackReply = `Here are some top ${fallbackQuery} picks for you!`;
          addToMemory(userId, "assistant", fallbackReply);

          return res.json({
            chat_text: fallbackReply,
            data_payload: { products: fallbackProducts, stores: null }
          });
        }
      }

      addToMemory(userId, "assistant", aiResult.reply);

      return res.json({
        chat_text: aiResult.reply,
        data_payload: { products: [], stores: null }
      });
    }

    // ============================
    // STOP MODE
    // ============================
    if (aiResult.intent === "stop") {
      return res.json({
        chat_text: "Conversation ended",
        data_payload: { status: "stopped" }
      });
    }

    // ============================
    // RULE EXECUTION
    // ============================
    const parsedRules = parseRules(aiResult.rules);

    const priority = { 1: 1, 3: 2, 2: 3, 4: 4 };
    parsedRules.sort((a, b) => (priority[a.type] || 99) - (priority[b.type] || 99));

    let products = [];
    let stores = null;
    let lastQuery = "";

    for (const rule of parsedRules) {
      try {
        switch (rule.type) {

          case 1:
            lastQuery = rule.data.join(" ");
            products = await scraper.getProducts(lastQuery);
            break;

          case 3:
            if (products.length) {
              products = scraper.filterProducts(products, rule.data);
            }
            break;

          case 2:
            lastQuery = rule.data.join(" ");
            stores = await scraper.getStores(lastQuery);
            break;

          case 4:
            // 🔥 FORCE STORE FETCH (IMPORTANT FIX)
            if (!stores) {
              const query =
                lastQuery ||
                (products[0]?.title || "");

              if (query) {
                stores = await scraper.getStores(query);
              }
            }
            break;
        }

      } catch (err) {
        console.error("Rule error:", err.message);
      }
    }

    const reply = aiResult.reply || "Here are your results";
    addToMemory(userId, "assistant", reply);

    // ============================
    // 🔥 FINAL FIX (IMPORTANT)
    // ============================
    if (stores && stores.stores?.length) {
      return res.json({
        chat_text: reply,
        data_payload: {
          products: [], // 🚨 REMOVE PRODUCTS
          stores: stores
        }
      });
    }

    return res.json({
      chat_text: reply,
      data_payload: {
        products: products || [],
        stores: null
      }
    });

  } catch (err) {
    console.error("AI Controller Error:", err);

    return res.status(500).json({
      ok: false,
      message: "AI processing failed"
    });
  }
}

module.exports = {
  handleChat
};