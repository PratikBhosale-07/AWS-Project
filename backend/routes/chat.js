// ============================
// 🌐 CHAT ROUTES
// ============================

const express = require("express");
const router = express.Router();

const { handleChat } = require("../controllers/aiController");

// 🔥 MAIN AI ROUTE
router.post("/chat", handleChat);

module.exports = router;