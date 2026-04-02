// ============================
// 🐍 SCRAPER SERVICE
// ============================

const { exec } = require("child_process");
const util = require("util");
const fs = require("fs");
const path = require("path");

const execPromise = util.promisify(exec);

// 📁 PATHS
const PYTHON_DIR = path.join(__dirname, "../../python");
const PAGE1_PATH = path.join(__dirname, "../../page1.json");
const PAGE2_PATH = path.join(__dirname, "../../page2.json");

// 🔹 RUN SCRIPT
async function runScript(script, query) {
  const fullPath = path.join(PYTHON_DIR, script);

  try {
    await execPromise(`python "${fullPath}" "${query}"`);
  } catch (err) {
    console.error("Python Error:", err.message);
  }
}

// 🔹 GET PRODUCTS
async function getProducts(query) {
  await runScript("scrape_pg1.py", query);

  if (fs.existsSync(PAGE1_PATH)) {
    const data = JSON.parse(fs.readFileSync(PAGE1_PATH, "utf8"));
    return data;
  }

  return [];
}

// 🔹 GET STORES
async function getStores(query) {
  await runScript("scrape_pg2.py", query);

  if (fs.existsSync(PAGE2_PATH)) {
    const data = JSON.parse(fs.readFileSync(PAGE2_PATH, "utf8"));
    return data;
  }

  return null;
}

// 🔹 FILTER PRODUCTS
function filterProducts(products, filters = []) {
  if (!filters.length) return products;

  return products.filter(p =>
    filters.some(f =>
      p.title?.toLowerCase().includes(f.toLowerCase())
    )
  );
}

module.exports = {
  getProducts,
  getStores,
  filterProducts
};