// ============================
// IMPORTS
// ============================
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const path = require("path");

const { initDB } = require("./db");
const authRoutes = require("./routes/auth");
const chatRoutes = require("./routes/chat");

// ============================
// APP INIT
// ============================
const app = express();

// ============================
// MIDDLEWARE
// ============================
app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE"]
}));

// increase limit for image upload
app.use(express.json({ limit: "10mb" }));

// serve frontend
app.use(express.static(path.join(__dirname, "../public")));

// ============================
// ROUTES
// ============================

// auth routes
//app.use("/auth", authRoutes);
app.use("/api/auth", authRoutes);

// AI routes
app.use("/api", chatRoutes);

// health check
app.get("/", (req, res) => {
  res.send("API Running");
});

// ============================
// START SERVER
// ============================
const PORT = process.env.PORT || 5000;

initDB();

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});